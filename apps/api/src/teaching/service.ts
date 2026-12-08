// Rules for the teacher side (phase 7). Order of checks in every action (CLAUDE.md rule 3):
// the route already checked token and role; here comes ownership, then the class's state.
import { createHash } from 'node:crypto';
import {
  fitsInDay,
  sessionCounts,
  tallySessions,
  type AttendanceBatch,
  type AttendanceMark,
  type AttendanceSaved,
  type ClassSession,
  type ExtraClassBody,
  type LabRecordBatch,
  type LabRecordsSaved,
  type Peek,
  type RescheduleBody,
  type SessionStudentsResponse,
  type TimetableResponse,
  type Zone,
} from '@skolar/shared';
import { figure } from '../attendance/summary.js';
import { HttpError } from '../lib/http-error.js';
import type { MarkRow, NotificationInput, SessionRow, TeachingStore } from './store.js';

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Mon 7 Dec, period 1" for notification text. */
export function when(date: string, period: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  return `${WEEKDAY[day.getUTCDay()]} ${day.getUTCDate()} ${MONTH[day.getUTCMonth()]}, period ${period}`;
}

// ---------------------------------------------------------------- reading

export async function toClassSessions(store: TeachingStore, rows: SessionRow[], withAttendance: boolean): Promise<ClassSession[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const fromIds = [...new Set(rows.map((r) => r.movedFromSessionId).filter((id): id is string => id !== null))];
  const [from, to, marks] = await Promise.all([
    Promise.all(fromIds.map((id) => store.session(id))),
    store.movedTo(ids),
    withAttendance ? store.marks(ids) : Promise.resolve([] as MarkRow[]),
  ]);
  return rows
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period)
    .map((r) => {
      const source = from.find((f) => f?.id === r.movedFromSessionId) ?? null;
      const target = to.find((t) => t.movedFromSessionId === r.id) ?? null;
      const own = marks.filter((m) => m.sessionId === r.id);
      return {
        sessionId: r.id,
        date: r.date,
        period: r.period,
        periods: r.periods,
        room: r.room,
        status: r.status,
        subject: { subjectId: r.subject.id, code: r.subject.code, name: r.subject.name, type: r.subject.type },
        section: { sectionId: r.section.id, name: r.section.name },
        movedFrom: source ? { date: source.date, period: source.period } : null,
        movedTo: target ? { date: target.date, period: target.period } : null,
        attendance: withAttendance && own.length > 0 ? { present: own.filter((m) => m.status === 'Present').length, marked: own.length } : null,
      };
    });
}

export async function teacherSessionsOn(store: TeachingStore, teacherId: string, date: string): Promise<ClassSession[]> {
  return toClassSessions(store, await store.sessionsOn(date, { teacherId }), true);
}

export async function studentSessionsOn(store: TeachingStore, studentId: string, semester: number, date: string): Promise<ClassSession[]> {
  const classes = await store.studentClasses(studentId, semester);
  if (classes.length === 0) return [];
  return toClassSessions(store, await store.sessionsOn(date, { classes }), false);
}

export async function timetable(store: TeachingStore, teacherId: string): Promise<TimetableResponse> {
  const slots = (await store.slots()).sort((a, b) => a.weekday - b.weekday || a.period - b.period || a.section.name.localeCompare(b.section.name));
  const ref = (s: (typeof slots)[number]) => ({
    subject: { subjectId: s.subject.id, code: s.subject.code, name: s.subject.name, type: s.subject.type },
    section: { sectionId: s.section.id, name: s.section.name },
  });
  const myClasses = new Map<string, TimetableResponse['myClasses'][number]>();
  for (const s of slots) {
    const key = `${s.subject.id}:${s.section.id}`;
    if (s.teacher.id === teacherId && !myClasses.has(key)) myClasses.set(key, { ...ref(s), periods: s.periods, room: s.room });
  }
  return {
    slots: slots.map((s) => ({
      slotId: s.id,
      weekday: s.weekday,
      period: s.period,
      periods: s.periods,
      room: s.room,
      ...ref(s),
      teacher: { teacherId: s.teacher.id, name: s.teacher.name },
      mine: s.teacher.id === teacherId,
    })),
    rooms: [...new Set(slots.map((s) => s.room))].sort(),
    myClasses: [...myClasses.values()].sort((a, b) => a.subject.code.localeCompare(b.subject.code) || a.section.name.localeCompare(b.section.name)),
  };
}

/** Ownership: a teacher may act only on their own classes (test T14). */
async function ownSession(store: TeachingStore, teacherId: string, sessionId: string): Promise<SessionRow> {
  const row = await store.session(sessionId);
  if (!row) throw new HttpError(404, 'not_found', 'Class not found.');
  if (row.teacherId !== teacherId) throw new HttpError(403, 'forbidden', 'This is not your class.');
  return row;
}

/** Held and Extra classes of one subject in one section, oldest first. */
function countedInOrder(rows: SessionRow[]): SessionRow[] {
  return rows.filter((r) => sessionCounts(r.status)).sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period);
}

/** Lab records apply from the second lab class of a batch (test T11). */
function labRecordState(row: SessionRow, history: SessionRow[], attendanceSaved: boolean): { open: boolean; note: string | null } {
  if (row.subject.type !== 'lab') return { open: false, note: null };
  if (row.status === 'Cancelled' || row.status === 'Rescheduled') return { open: false, note: 'This class did not take place.' };
  if (!sessionCounts(row.status) || !attendanceSaved) return { open: false, note: 'Save attendance first. Lab records open after that.' };
  const first = countedInOrder(history)[0];
  if (!first || first.id === row.id) return { open: false, note: 'No lab records for the first lab class.' };
  return { open: true, note: null };
}

function peekFor(studentId: string, counted: SessionRow[], marks: MarkRow[]): Peek {
  const mine = counted.map((s) => ({ status: s.status, mark: marks.find((m) => m.sessionId === s.id && m.studentId === studentId)?.status ?? null }));
  const fig = figure(tallySessions(mine));
  const lastFive = mine.flatMap((s) => (s.mark ? [s.mark] : [])).slice(-5);
  return { attended: fig.attended, total: fig.total, percent: fig.percent, zone: fig.zone, lastFive };
}

export async function sessionStudents(store: TeachingStore, teacherId: string, sessionId: string): Promise<SessionStudentsResponse> {
  const row = await ownSession(store, teacherId, sessionId);
  const [students, history] = await Promise.all([store.enrolled(row.subject.id, row.section.id), store.sessionsOfClass(row.subject.id, row.section.id)]);
  const counted = countedInOrder(history);
  const ids = [...new Set([...counted.map((s) => s.id), row.id])];
  const [marks, labs, [session]] = await Promise.all([store.marks(ids), store.labRecords([row.id]), toClassSessions(store, [row], true)]);
  const lab = labRecordState(row, history, marks.some((m) => m.sessionId === row.id));
  return {
    session: session as ClassSession,
    labRecordsOpen: lab.open,
    labRecordsNote: lab.note,
    students: students.map((st) => ({
      studentId: st.id,
      regNo: st.regNo,
      name: st.name,
      photoUrl: null,
      mark: marks.find((m) => m.sessionId === row.id && m.studentId === st.id)?.status ?? null,
      labSubmitted: lab.open ? (labs.find((l) => l.studentId === st.id)?.submitted ?? null) : null,
      peek: peekFor(st.id, counted, marks),
    })),
  };
}

// ---------------------------------------------------------------- class changes

function notOpenForChange(row: SessionRow): HttpError | null {
  if (row.status === 'Cancelled') return new HttpError(409, 'cancelled', 'This class is already cancelled.');
  if (row.status === 'Rescheduled') return new HttpError(409, 'moved', 'This class was already moved.');
  if (row.status === 'Held') return new HttpError(409, 'already_held', 'Attendance is already taken for this class.');
  return null;
}

async function studentsToTell(store: TeachingStore, row: Pick<SessionRow, 'subject' | 'section'>): Promise<string[]> {
  return (await store.enrolled(row.subject.id, row.section.id)).map((s) => s.id);
}

function toEach(studentIds: string[], n: Omit<NotificationInput, 'studentId' | 'teacherId'>): NotificationInput[] {
  return studentIds.map((studentId) => ({ ...n, studentId }));
}

export async function cancelSession(store: TeachingStore, teacherId: string, sessionId: string): Promise<ClassSession> {
  return store.transaction(async (tx) => {
    const row = await ownSession(tx, teacherId, sessionId);
    const blocked = notOpenForChange(row);
    if (blocked) throw blocked;
    if ((await tx.marks([row.id])).length > 0) throw new HttpError(409, 'already_held', 'Attendance is already taken for this class.');

    await tx.updateSession(row.id, { status: 'Cancelled' });
    await tx.audit([{ actorTeacherId: teacherId, entity: 'ClassSession', entityId: row.id, before: { status: row.status }, after: { status: 'Cancelled' } }]);
    await tx.notify(
      toEach(await studentsToTell(tx, row), {
        type: 'ClassCancelled',
        title: 'Class cancelled',
        body: `${row.subject.name} on ${when(row.date, row.period)} is cancelled.`,
        data: { sessionId: row.id },
      }),
    );
    const [updated] = await toClassSessions(tx, [{ ...row, status: 'Cancelled' }], true);
    return updated as ClassSession;
  });
}

export async function rescheduleSession(store: TeachingStore, teacherId: string, sessionId: string, to: RescheduleBody, today: string): Promise<ClassSession> {
  return store.transaction(async (tx) => {
    const row = await ownSession(tx, teacherId, sessionId);
    const blocked = notOpenForChange(row);
    if (blocked) throw blocked;
    if ((await tx.marks([row.id])).length > 0) throw new HttpError(409, 'already_held', 'Attendance is already taken for this class.');
    if (to.date < today) throw new HttpError(400, 'past_date', 'Pick today or a later date.');
    if (!fitsInDay(to.period, row.periods)) throw new HttpError(400, 'does_not_fit', `This class needs ${row.periods} periods in a row.`);
    if (to.date === row.date && to.period === row.period) throw new HttpError(400, 'same_time', 'Pick a different date or period.');

    // Clashes are allowed (no approval needed): the new class is created whatever else is in that slot.
    await tx.updateSession(row.id, { status: 'Rescheduled' });
    const moved = await tx.createSession({
      date: to.date,
      period: to.period,
      periods: row.periods,
      room: to.room,
      status: row.status === 'Extra' ? 'Extra' : 'Scheduled',
      slotId: null,
      teacherId,
      subjectId: row.subject.id,
      sectionId: row.section.id,
      movedFromSessionId: row.id,
    });
    await tx.audit([
      { actorTeacherId: teacherId, entity: 'ClassSession', entityId: row.id, before: { status: row.status }, after: { status: 'Rescheduled', movedTo: moved.id } },
      { actorTeacherId: teacherId, entity: 'ClassSession', entityId: moved.id, before: null, after: { date: to.date, period: to.period, room: to.room, movedFrom: row.id } },
    ]);
    await tx.notify(
      toEach(await studentsToTell(tx, row), {
        type: 'ClassRescheduled',
        title: 'Class rescheduled',
        body: `${row.subject.name} moves from ${when(row.date, row.period)} to ${when(to.date, to.period)}, ${to.room}.`,
        data: { sessionId: moved.id },
      }),
    );
    const [created] = await toClassSessions(tx, [moved], true);
    return created as ClassSession;
  });
}

export async function addExtraClass(store: TeachingStore, teacherId: string, body: ExtraClassBody, today: string): Promise<ClassSession> {
  const mine = (await store.slots()).find((s) => s.teacher.id === teacherId && s.subject.id === body.subjectId && s.section.id === body.sectionId);
  if (!mine) throw new HttpError(403, 'forbidden', 'You do not teach this class.');
  if (body.date < today) throw new HttpError(400, 'past_date', 'Pick today or a later date.');
  if (!fitsInDay(body.period, mine.periods)) throw new HttpError(400, 'does_not_fit', `This class needs ${mine.periods} periods in a row.`);

  return store.transaction(async (tx) => {
    const created = await tx.createSession({
      date: body.date,
      period: body.period,
      periods: mine.periods,
      room: body.room,
      status: 'Extra',
      slotId: null,
      teacherId,
      subjectId: body.subjectId,
      sectionId: body.sectionId,
      movedFromSessionId: null,
    });
    await tx.audit([{ actorTeacherId: teacherId, entity: 'ClassSession', entityId: created.id, before: null, after: { status: 'Extra', date: body.date, period: body.period, room: body.room } }]);
    await tx.notify(
      toEach(await studentsToTell(tx, created), {
        type: 'ExtraClass',
        title: 'Extra class',
        body: `${created.subject.name} extra class on ${when(body.date, body.period)}, ${body.room}.`,
        data: { sessionId: created.id },
      }),
    );
    const [out] = await toClassSessions(tx, [created], true);
    return out as ClassSession;
  });
}

export async function changeRoom(store: TeachingStore, teacherId: string, sessionId: string, room: string, today: string): Promise<ClassSession> {
  return store.transaction(async (tx) => {
    const row = await ownSession(tx, teacherId, sessionId);
    if (row.status === 'Cancelled' || row.status === 'Rescheduled') throw notOpenForChange(row) as HttpError;
    if (row.date < today) throw new HttpError(409, 'past_class', 'This class has already happened.');
    if (row.room !== room) {
      await tx.updateSession(row.id, { room });
      await tx.audit([{ actorTeacherId: teacherId, entity: 'ClassSession', entityId: row.id, before: { room: row.room }, after: { room } }]);
      await tx.notify(
        toEach(await studentsToTell(tx, row), {
          type: 'RoomChange',
          title: 'Room changed',
          body: `${row.subject.name} on ${when(row.date, row.period)} moves to ${room}.`,
          data: { sessionId: row.id },
        }),
      );
    }
    const [out] = await toClassSessions(tx, [{ ...row, room }], true);
    return out as ClassSession;
  });
}

// ---------------------------------------------------------------- attendance and lab records

function hashOf(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

/**
 * Rule 6: a batch runs once per idempotency key. A repeat with the same body gets the first
 * answer back; the same key with a different body, or from another teacher, is refused.
 */
async function once<T>(store: TeachingStore, teacherId: string, key: string, requestHash: string, run: (tx: TeachingStore) => Promise<T>): Promise<T> {
  const replay = (stored: Awaited<ReturnType<TeachingStore['findKey']>>): T | null => {
    if (!stored) return null;
    if (stored.teacherId !== teacherId || stored.requestHash !== requestHash) {
      throw new HttpError(409, 'key_reused', 'This save was already used for different changes.');
    }
    return stored.response as T;
  };
  try {
    return await store.transaction(async (tx) => {
      const earlier = replay(await tx.findKey(key));
      if (earlier) return earlier;
      const response = await run(tx);
      await tx.saveKey(key, { teacherId, requestHash, response });
      return response;
    });
  } catch (err) {
    // Two copies of the same batch at once: the second loses the unique key race; answer as a repeat.
    const earlier = replay(await store.findKey(key));
    if (earlier) return earlier;
    throw err;
  }
}

const ZONE_RANK: Record<Zone, number> = { green: 0, amber: 1, red: 2 };

function lowAttendanceNote(subject: string, percent: number, zone: Zone): Pick<NotificationInput, 'title' | 'body'> {
  return zone === 'red'
    ? { title: 'Low attendance', body: `Your ${subject} attendance is ${percent.toFixed(2)}%, below 65%. Below 65% you cannot sit the end-sem exam.` }
    : { title: 'Low attendance', body: `Your ${subject} attendance is ${percent.toFixed(2)}%, below 75%. Below 75% you need condonation to sit the end-sem exam.` };
}

export async function saveAttendance(store: TeachingStore, teacherId: string, sessionId: string, batch: AttendanceBatch, today: string): Promise<AttendanceSaved> {
  const marks = [...batch.marks].sort((a, b) => a.studentId.localeCompare(b.studentId));
  return once(store, teacherId, batch.idempotencyKey, hashOf({ kind: 'attendance', sessionId, marks }), async (tx) => {
    const row = await ownSession(tx, teacherId, sessionId);
    if (row.status === 'Cancelled' || row.status === 'Rescheduled') throw notOpenForChange(row) as HttpError;
    if (row.date > today) throw new HttpError(409, 'not_yet', 'This class has not happened yet.');

    const enrolled = new Set((await tx.enrolled(row.subject.id, row.section.id)).map((s) => s.id));
    if (marks.some((m) => !enrolled.has(m.studentId))) throw new HttpError(400, 'unknown_student', 'Someone in this list is not in this class.');

    const before = await tx.marks([row.id]);
    const beforeOf = (studentId: string) => before.find((b) => b.studentId === studentId)?.status ?? null;
    const changed = marks.filter((m) => beforeOf(m.studentId) !== m.mark);

    // Rule 5: edits are allowed all semester, and every change is written to the audit log.
    const written = await tx.writeMarks(changed.map((m) => ({ sessionId: row.id, studentId: m.studentId, status: m.mark })), teacherId);
    await tx.audit(
      changed.map((m) => {
        const prev = beforeOf(m.studentId);
        return {
          actorTeacherId: teacherId,
          entity: 'AttendanceRecord',
          entityId: written.find((w) => w.studentId === m.studentId)?.id ?? row.id,
          before: prev ? { sessionId: row.id, studentId: m.studentId, status: prev } : null,
          after: { sessionId: row.id, studentId: m.studentId, status: m.mark },
        };
      }),
    );
    const status = row.status === 'Scheduled' ? 'Held' : row.status;
    if (status !== row.status) {
      await tx.updateSession(row.id, { status });
      await tx.audit([{ actorTeacherId: teacherId, entity: 'ClassSession', entityId: row.id, before: { status: row.status }, after: { status } }]);
    }

    await warnLowAttendance(tx, { ...row, status }, row.status, changed, before);

    const after = new Map(before.map((b) => [b.studentId, b.status] as const));
    for (const m of marks) after.set(m.studentId, m.mark);
    const values = [...after.values()];
    return { sessionId: row.id, status, present: values.filter((v) => v === 'Present').length, marked: values.length };
  });
}

/** Tell a student when this save drops a subject below 75% or below 65% (not again while it stays there). */
async function warnLowAttendance(
  tx: TeachingStore,
  row: SessionRow,
  oldStatus: SessionRow['status'],
  changed: Array<{ studentId: string; mark: AttendanceMark }>,
  before: MarkRow[],
): Promise<void> {
  const worse = changed.filter((c) => c.mark === 'Absent');
  if (worse.length === 0) return;
  const history = countedInOrder(await tx.sessionsOfClass(row.subject.id, row.section.id)).map((s) => (s.id === row.id ? row : s));
  const marks = await tx.marks(history.map((s) => s.id));
  const notes: NotificationInput[] = [];
  for (const { studentId } of worse) {
    const markOf = (sessionId: string) => marks.find((m) => m.sessionId === sessionId && m.studentId === studentId)?.status ?? null;
    const afterFig = figure(tallySessions(history.map((s) => ({ status: s.status, mark: markOf(s.id) }))));
    const prior = before.find((b) => b.studentId === studentId)?.status ?? null;
    const beforeFig = figure(
      tallySessions(history.map((s) => (s.id === row.id ? { status: oldStatus, mark: prior } : { status: s.status, mark: markOf(s.id) }))),
    );
    if (!afterFig.zone || afterFig.zone === 'green' || afterFig.percent === null) continue;
    if (beforeFig.zone && ZONE_RANK[beforeFig.zone] >= ZONE_RANK[afterFig.zone]) continue;
    notes.push({ studentId, type: 'LowAttendance', ...lowAttendanceNote(row.subject.name, afterFig.percent, afterFig.zone), data: { subjectId: row.subject.id } });
  }
  await tx.notify(notes);
}

export async function saveLabRecords(store: TeachingStore, teacherId: string, sessionId: string, batch: LabRecordBatch): Promise<LabRecordsSaved> {
  const records = [...batch.records].sort((a, b) => a.studentId.localeCompare(b.studentId));
  return once(store, teacherId, batch.idempotencyKey, hashOf({ kind: 'lab', sessionId, records }), async (tx) => {
    const row = await ownSession(tx, teacherId, sessionId);
    if (row.subject.type !== 'lab') throw new HttpError(409, 'not_lab', 'Lab records are only for lab classes.');
    const saved = (await tx.marks([row.id])).length > 0;
    const state = labRecordState(row, await tx.sessionsOfClass(row.subject.id, row.section.id), saved);
    if (!state.open) throw new HttpError(409, 'lab_records_closed', state.note ?? 'Lab records are not open for this class.');

    const enrolled = new Set((await tx.enrolled(row.subject.id, row.section.id)).map((s) => s.id));
    if (records.some((r) => !enrolled.has(r.studentId))) throw new HttpError(400, 'unknown_student', 'Someone in this list is not in this class.');

    const before = await tx.labRecords([row.id]);
    const beforeOf = (studentId: string) => before.find((b) => b.studentId === studentId)?.submitted ?? null;
    const changed = records.filter((r) => beforeOf(r.studentId) !== r.submitted);
    const written = await tx.writeLabRecords(changed.map((r) => ({ sessionId: row.id, studentId: r.studentId, submitted: r.submitted })), teacherId);
    await tx.audit(
      changed.map((r) => {
        const prev = beforeOf(r.studentId);
        return {
          actorTeacherId: teacherId,
          entity: 'LabRecord',
          entityId: written.find((w) => w.studentId === r.studentId)?.id ?? row.id,
          before: prev === null ? null : { sessionId: row.id, studentId: r.studentId, submitted: prev },
          after: { sessionId: row.id, studentId: r.studentId, submitted: r.submitted },
        };
      }),
    );
    const after = new Map(before.map((b) => [b.studentId, b.submitted] as const));
    for (const r of records) after.set(r.studentId, r.submitted);
    const values = [...after.values()];
    return { sessionId: row.id, submitted: values.filter(Boolean).length, recorded: values.length };
  });
}
