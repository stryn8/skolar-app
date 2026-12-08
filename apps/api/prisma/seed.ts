// `pnpm --filter api db:seed`: resets the database to the demo state in docs/seed-data.md.
//
// - Deterministic: fixed random seed and name-based ids, so the same day gives the same data.
// - Dates are relative to today (India time): 10 weeks of history, today and the next
//   two weeks stay Scheduled.
// - Runs in one transaction. Wipes every app table, then keeps sign-in links (authUserId)
//   and push tokens by email, so reseeding does not sign anyone out.
// - The demo Gmail addresses come only from .env (DEMO_STUDENT_EMAIL, DEMO_TEACHER_EMAIL,
//   and DEMO_ADMIN_EMAIL for the web dashboard; without it the seed adds no admin).
import '../src/load-env.js';
import {
  attendancePercent,
  attendanceZone,
  cgpa,
  gradeForMarks,
  maskEmail,
  sessionCounts,
  skipAdvice,
  theoryTotal,
  type AttendanceMark,
  type SessionStatus,
  type Zone,
} from '@skolar/shared';
import type { Prisma } from '../src/generated/prisma/client.js';
import { prisma } from '../src/lib/prisma.js';
import { when as sessionLabel } from '../src/teaching/service.js';
import { requireEnv } from '../src/load-env.js';
import {
  BATCHES,
  BRANCH,
  CLASS_SECTION,
  DAYS_AHEAD,
  DEMO_PAST_SEMESTERS,
  MILESTONES,
  PERIOD_START,
  SEED_RANDOM,
  SEMESTER,
  STUDENT_NAMES,
  SUBJECTS,
  TEACHERS,
  TIMETABLE,
  WEEKS_OF_HISTORY,
  regNo,
  type BatchKey,
  type SubjectCode,
  type TeacherKey,
} from './seed/data.js';
import {
  addDays,
  atIndiaTime,
  daysBetween,
  isoWeekday,
  makeRng,
  must,
  randInt,
  shuffle,
  sid,
  todayInIndia,
  ymd,
} from './seed/util.js';

const demoStudentEmail = requireEnv('DEMO_STUDENT_EMAIL').trim().toLowerCase();
const demoTeacherEmail = requireEnv('DEMO_TEACHER_EMAIL').trim().toLowerCase();
const demoAdminEmail = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase() || null;
if (new Set([demoStudentEmail, demoTeacherEmail, demoAdminEmail ?? '']).size !== 3) {
  throw new Error('DEMO_STUDENT_EMAIL, DEMO_TEACHER_EMAIL and DEMO_ADMIN_EMAIL must all be different.');
}
const demoAdminId = sid('admin:demo');

const rng = makeRng(SEED_RANDOM);
const today = todayInIndia();
const yesterday = addDays(today, -1);
const semesterStart = addDays(today, 1 - isoWeekday(today) - 7 * WEEKS_OF_HISTORY);
const lastDay = addDays(today, DAYS_AHEAD);

function when(date: Date, period: number, extraMinutes = 0): Date {
  const [hh, mm] = must(PERIOD_START[period], `period ${period}`);
  return atIndiaTime(date, hh, mm + extraMinutes);
}
function label(date: Date, period: number): string {
  return sessionLabel(ymd(date), period);
}

// ---------------------------------------------------------------- people and structure

const teachers = TEACHERS.map((t) => ({
  key: t.key as TeacherKey,
  id: sid(`teacher:${t.key}`),
  name: t.name,
  email: t.email ?? demoTeacherEmail,
}));
const teacherId = (key: TeacherKey) => must(teachers.find((t) => t.key === key), `teacher ${key}`).id;

const subjects = SUBJECTS.map((s) => ({ ...s, id: sid(`subject:${s.code}`) }));
const subject = (code: SubjectCode) => must(subjects.find((s) => s.code === code), `subject ${code}`);

const classSectionId = sid(`section:${CLASS_SECTION}`);
const batchId: Record<BatchKey, string> = {
  B1: sid(`section:${BATCHES.B1}`),
  B2: sid(`section:${BATCHES.B2}`),
};

type Profile = 'demo' | Zone;
const profiles: Zone[] = shuffle(rng, [
  ...Array<Zone>(20).fill('green'),
  ...Array<Zone>(6).fill('amber'),
  ...Array<Zone>(3).fill('red'),
]);

const students = STUDENT_NAMES.map((name, i) => {
  const n = i + 1;
  const reg = regNo(n);
  const pad = String(n).padStart(2, '0');
  return {
    n,
    regNo: reg,
    id: sid(`student:${reg}`),
    contactId: sid(`contact:${reg}`),
    name,
    email: n === 1 ? demoStudentEmail : `student${pad}@example.com`,
    phone: `+91 90000 000${pad}`,
    batch: (n <= 15 ? 'B1' : 'B2') as BatchKey,
    profile: (n === 1 ? 'demo' : must(profiles[i - 1], 'profile')) as Profile,
  };
});
const demoStudent = must(students[0], 'demo student');

const sectionFor = (code: SubjectCode, batch: BatchKey) =>
  subject(code).type === 'lab' ? batchId[batch] : classSectionId;

// ---------------------------------------------------------------- timetable and sessions

const slots = TIMETABLE.map((s) => ({
  ...s,
  id: sid(`slot:${s.weekday}:${s.period}:${s.subject}:${s.batch ?? 'class'}`),
  sectionId: s.batch ? batchId[s.batch] : classSectionId,
  teacherId: teacherId(subject(s.subject).teacher),
}));

interface SessionRow {
  id: string;
  date: Date;
  week: number;
  period: number;
  periods: number;
  room: string;
  status: SessionStatus;
  slotId: string | null;
  code: SubjectCode;
  sectionId: string;
  teacherId: string;
  movedFromSessionId: string | null;
}

const sessions: SessionRow[] = [];
for (let d = semesterStart; d <= lastDay; d = addDays(d, 1)) {
  const wd = isoWeekday(d);
  for (const slot of slots.filter((s) => s.weekday === wd)) {
    sessions.push({
      id: sid(`session:${slot.id}:${ymd(d)}`),
      date: d,
      week: Math.floor(daysBetween(semesterStart, d) / 7),
      period: slot.period,
      periods: slot.periods,
      room: slot.room,
      status: d < today ? 'Held' : 'Scheduled',
      slotId: slot.id,
      code: slot.subject,
      sectionId: slot.sectionId,
      teacherId: slot.teacherId,
      movedFromSessionId: null,
    });
  }
}

/** A past session by subject, week (0 = first week) and weekday. */
function pastSession(code: SubjectCode, week: number, weekday: number, batch?: BatchKey): SessionRow {
  const sectionId = batch ? batchId[batch] : classSectionId;
  return must(
    sessions.find(
      (s) => s.code === code && s.week === week && isoWeekday(s.date) === weekday && s.sectionId === sectionId && s.slotId,
    ),
    `session ${code} week ${week} day ${weekday}`,
  );
}

// About one cancellation per subject.
const cancelled: Array<[SubjectCode, number, number, BatchKey?]> = [
  ['DM701', 3, 4],
  ['DM702', 5, 3],
  ['DM703', 2, 2],
  ['DM704', 9, 1], // last week: notified
  ['DM711', 6, 3, 'B2'],
  ['DM712', 4, 2, 'B1'],
  ['DM721', 8, 5],
];
for (const [code, week, day, batch] of cancelled) pastSession(code, week, day, batch).status = 'Cancelled';
const cancelledTheoryD = pastSession('DM704', 9, 1);

// Room change: a Theory D class held in Room 104 last week.
const roomChanged = pastSession('DM704', 9, 2);
roomChanged.room = 'Room 104';

// Reschedule: last week's Monday Theory B moved to Thursday P1.
const rescheduledFrom = pastSession('DM702', 9, 1);
rescheduledFrom.status = 'Rescheduled';
const rescheduledTo: SessionRow = {
  ...rescheduledFrom,
  id: sid('session:rescheduled:DM702:w9'),
  date: addDays(rescheduledFrom.date, 3),
  period: 1,
  room: 'Room 101',
  status: 'Held',
  slotId: null,
  movedFromSessionId: rescheduledFrom.id,
};

// Extra classes: Theory C in week 4 (Thu P1), Lab A for B1 in week 7 (Fri P1 to P3).
const extraTheoryC: SessionRow = {
  ...pastSession('DM703', 4, 4),
  id: sid('session:extra:DM703:w4'),
  period: 1,
  room: 'Room 102',
  status: 'Extra',
  slotId: null,
};
const extraLabA: SessionRow = {
  ...pastSession('DM711', 7, 1, 'B1'),
  id: sid('session:extra:DM711:B1:w7'),
  date: addDays(pastSession('DM711', 7, 1, 'B1').date, 4),
  period: 1,
  periods: 3,
  status: 'Extra',
  slotId: null,
};
sessions.push(extraTheoryC, extraLabA);

const byTime = (a: SessionRow, b: SessionRow) => a.date.getTime() - b.date.getTime() || a.period - b.period;
const allSessions = [...sessions, rescheduledTo].sort(byTime);
const countedSessions = (code: SubjectCode, sectionId: string) =>
  allSessions.filter((s) => s.code === code && s.sectionId === sectionId && sessionCounts(s.status));

// ---------------------------------------------------------------- attendance

const ZONE_RANK: Record<Zone, number> = { red: 0, amber: 1, green: 2 };
const RATE_BAND: Record<Zone, [number, number]> = { green: [0.8, 0.95], amber: [0.66, 0.74], red: [0.5, 0.62] };
const DEMO_RATE: Partial<Record<SubjectCode, [number, Zone]>> = {
  DM701: [0.85, 'green'],
  DM702: [0.7, 'amber'],
  DM703: [0.6, 'red'],
};

/** Attended count closest to the rate that still lands in the wanted zone. */
function fitAttended(total: number, rate: number, zone: Zone): number {
  let attended = Math.min(total, Math.max(0, Math.round(rate * total)));
  for (let guard = 0; guard <= total; guard++) {
    const got = attendanceZone({ attended, total });
    if (got === null || got === zone) return attended;
    attended += ZONE_RANK[got] > ZONE_RANK[zone] ? -1 : 1;
  }
  throw new Error(`Seed bug: cannot reach ${zone} with ${total} classes`);
}

interface AttendanceRow { id: string; sessionId: string; studentId: string; status: AttendanceMark; at: Date }
const attendance: AttendanceRow[] = [];

for (const st of students) {
  const baseZone: Zone = st.profile === 'demo' ? 'green' : st.profile;
  const [lo, hi] = RATE_BAND[baseZone];
  const base = lo + rng() * (hi - lo);
  for (const sub of subjects) {
    const counted = countedSessions(sub.code, sectionFor(sub.code, st.batch));
    const [rate, zone] =
      st.profile === 'demo'
        ? (DEMO_RATE[sub.code] ?? [0.9, 'green'])
        : [Math.min(hi, Math.max(lo, base + (rng() - 0.5) * 0.06)), baseZone];
    const attended = fitAttended(counted.length, rate, zone);
    const absent = new Set(shuffle(rng, counted.map((s) => s.id)).slice(0, counted.length - attended));
    for (const s of counted) {
      const id = sid(`attendance:${s.id}:${st.id}`);
      attendance.push({ id, sessionId: s.id, studentId: st.id, status: absent.has(s.id) ? 'Absent' : 'Present', at: when(s.date, s.period, 50) });
    }
  }
}

// Three later edits by the demo teacher (Theory A, earlier weeks, green students): Absent -> Present.
const theoryA = subject('DM701');
const editedBy = teacherId('T1');
const edits = students
  .filter((s) => s.profile === 'green')
  .slice(0, 3)
  .map((st) => {
    const firstTheoryA = countedSessions('DM701', classSectionId).map((s) => s.id);
    const row = must(
      attendance.find((a) => a.studentId === st.id && a.status === 'Absent' && firstTheoryA.includes(a.sessionId)),
      `absent Theory A record for ${st.regNo}`,
    );
    row.status = 'Present';
    return { row, at: atIndiaTime(yesterday, 17, 30) };
  });

// ---------------------------------------------------------------- lab records

interface LabRow { id: string; sessionId: string; studentId: string; submitted: boolean; updatedById: string; at: Date }
const labRecords: LabRow[] = [];
for (const sub of subjects.filter((s) => s.type === 'lab')) {
  for (const batch of ['B1', 'B2'] as const) {
    const [, ...afterFirst] = countedSessions(sub.code, batchId[batch]); // none for the first lab session
    const members = students.filter((s) => s.batch === batch);
    afterFirst.forEach((s, index) => {
      for (const st of members) {
        const submitted = st.profile === 'demo' ? !(sub.code === 'DM711' && index === 2) : rng() < 0.9;
        labRecords.push({
          id: sid(`lab:${s.id}:${st.id}`),
          sessionId: s.id,
          studentId: st.id,
          submitted,
          updatedById: teacherId(sub.teacher),
          at: when(s.date, s.period, 170),
        });
      }
    });
  }
}

// ---------------------------------------------------------------- marks and results

const enrollments = students.flatMap((st) =>
  subjects.map((sub) => ({
    id: sid(`enrollment:${st.regNo}:${sub.code}`),
    studentId: st.id,
    sectionId: sectionFor(sub.code, st.batch),
    subjectId: sub.id,
    semester: SEMESTER,
    st,
    sub,
  })),
);

const MARKS_STATE: Partial<Record<SubjectCode, 'Draft' | 'Submitted' | 'Released'>> = {
  DM701: 'Released',
  DM711: 'Released',
  DM702: 'Submitted',
  DM712: 'Submitted',
  DM703: 'Draft',
};
const marks: Prisma.MarksCreateManyInput[] = [];
for (const e of enrollments) {
  const state = MARKS_STATE[e.sub.code];
  if (!state) continue;
  const demo = e.st.profile === 'demo';
  let components: Record<string, number>;
  let total: number;
  if (e.sub.type === 'lab') {
    const dayToDay = demo ? 70 : randInt(rng, 52, 76);
    const finalTest = demo ? 16 : randInt(rng, 10, 19);
    components = { dayToDay, finalTest };
    total = dayToDay + finalTest;
  } else {
    // Demo student's Theory A matches the worked example: 24 + 38 + 16 = 78 -> A.
    const parts = demo && e.sub.code === 'DM701'
      ? { mid: 24, end: 38, ta: 16 }
      : { mid: randInt(rng, 14, 28), end: randInt(rng, 22, 46), ta: randInt(rng, 11, 19) };
    components = parts;
    total = theoryTotal(parts);
  }
  marks.push({
    id: sid(`marks:${e.id}`),
    enrollmentId: e.id,
    components,
    total,
    grade: gradeForMarks(total),
    state,
    submittedAt: state === 'Draft' ? null : atIndiaTime(addDays(today, -3), 10),
    releasedAt: state === 'Released' ? atIndiaTime(yesterday, 12) : null,
  });
}

const semesterResults: Prisma.SemesterResultCreateManyInput[] = students.flatMap((st) =>
  DEMO_PAST_SEMESTERS.map(({ semester, credits, creditPoints: demoPoints }) => {
    const creditPoints = st.profile === 'demo' ? demoPoints : Math.round((6.5 + rng() * 2.7) * credits * 2) / 2;
    return {
      id: sid(`semester:${st.regNo}:${semester}`),
      studentId: st.id,
      semester,
      credits,
      creditPoints,
      sgpa: must(cgpa([{ creditPoints, credits }]), 'sgpa'),
    };
  }),
);

// ---------------------------------------------------------------- syllabus

const syllabus: Prisma.SyllabusItemCreateManyInput[] = [];
for (const sub of subjects) {
  let order = 0;
  const add = (module: number, topic: string, isExperiment = false) =>
    syllabus.push({ id: sid(`syllabus:${sub.code}:${++order}`), subjectId: sub.id, module, topic, isExperiment, order });
  if (sub.type === 'theory') {
    for (let m = 1; m <= 5; m++) {
      const topics = randInt(rng, 3, 4);
      for (let t = 1; t <= topics; t++) add(m, `Topic ${m}.${t}`);
    }
  } else if (sub.type === 'lab') {
    for (let i = 1; i <= 10; i++) add(1, `Experiment ${i}`, true);
  } else {
    MILESTONES[sub.type].forEach((step) => add(1, step));
  }
}

// ---------------------------------------------------------------- notifications

const demoTheoryC = countedSessions('DM703', classSectionId);
const demoTheoryCAttended = demoTheoryC.filter((s) =>
  attendance.some((a) => a.sessionId === s.id && a.studentId === demoStudent.id && a.status === 'Present'),
).length;
const theoryCPercent = must(attendancePercent({ attended: demoTheoryCAttended, total: demoTheoryC.length }), 'Theory C %');

const notifications: Prisma.NotificationCreateManyInput[] = [
  {
    id: sid('notification:cancelled:DM704'),
    studentId: demoStudent.id,
    type: 'ClassCancelled',
    title: 'Class cancelled',
    body: `Theory D on ${label(cancelledTheoryD.date, cancelledTheoryD.period)} is cancelled.`,
    data: { sessionId: cancelledTheoryD.id },
    createdAt: atIndiaTime(addDays(cancelledTheoryD.date, -1), 19),
    readAt: atIndiaTime(addDays(cancelledTheoryD.date, -1), 20),
  },
  {
    id: sid('notification:room:DM704'),
    studentId: demoStudent.id,
    type: 'RoomChange',
    title: 'Room changed',
    body: `Theory D on ${label(roomChanged.date, roomChanged.period)} moves to Room 104.`,
    data: { sessionId: roomChanged.id },
    createdAt: atIndiaTime(roomChanged.date, 8),
  },
  {
    id: sid('notification:rescheduled:DM702'),
    studentId: demoStudent.id,
    type: 'ClassRescheduled',
    title: 'Class rescheduled',
    body: `Theory B moves from ${label(rescheduledFrom.date, rescheduledFrom.period)} to ${label(rescheduledTo.date, rescheduledTo.period)}, Room 101.`,
    data: { sessionId: rescheduledTo.id },
    createdAt: atIndiaTime(rescheduledFrom.date, 8),
  },
  {
    id: sid('notification:low:DM703'),
    studentId: demoStudent.id,
    type: 'LowAttendance',
    title: 'Low attendance',
    body: `Your Theory C attendance is ${theoryCPercent.toFixed(2)}%, below 65%. Below 65% you cannot sit the end-sem exam.`,
    data: { subjectId: subject('DM703').id },
    createdAt: atIndiaTime(yesterday, 18),
  },
  {
    id: sid('notification:grade:DM701'),
    studentId: demoStudent.id,
    type: 'GradeReleased',
    title: 'Grade released',
    body: 'Theory A marks are out. Open Grades to see them.',
    data: { subjectId: theoryA.id },
    createdAt: atIndiaTime(yesterday, 12),
  },
  {
    id: sid('notification:teacher:grade:DM701'),
    teacherId: editedBy,
    type: 'GradeReleased',
    title: 'Marks released',
    body: 'Theory A marks are now visible to students.',
    data: { subjectId: theoryA.id },
    createdAt: atIndiaTime(yesterday, 12),
  },
  {
    id: sid('notification:teacher:extra:DM711'),
    teacherId: editedBy,
    type: 'ExtraClass',
    title: 'Extra class added',
    body: `Lab A (${BATCHES.B1}) extra class on ${label(extraLabA.date, extraLabA.period)}, ${extraLabA.room}.`,
    data: { sessionId: extraLabA.id },
    createdAt: atIndiaTime(addDays(extraLabA.date, -1), 16),
    readAt: atIndiaTime(addDays(extraLabA.date, -1), 17),
  },
];

// ---------------------------------------------------------------- write

const APP_TABLES = [
  'AuditLog', 'IdempotencyKey', 'Device', 'Notification', 'AttendanceRecord', 'LabRecord', 'Marks',
  'SemesterResult', 'SyllabusItem', 'ClassSession', 'TimetableSlot', 'Enrollment', 'Section', 'Subject',
  'Student', 'Teacher', 'Admin', 'Contact',
];

const sessionInput = (s: SessionRow): Prisma.ClassSessionCreateManyInput => ({
  id: s.id,
  date: s.date,
  period: s.period,
  periods: s.periods,
  room: s.room,
  status: s.status,
  slotId: s.slotId,
  subjectId: subject(s.code).id,
  sectionId: s.sectionId,
  teacherId: s.teacherId,
  movedFromSessionId: s.movedFromSessionId,
});

const started = Date.now();
const kept = await prisma.$transaction(
  async (tx) => {
    // Keep sign-in links and push tokens across reseeds, matched by email.
    const links = await tx.$queryRaw<{ email: string; auth: string }[]>`
      select c.email, s."authUserId"::text as auth from "Student" s join "Contact" c on c."regNo" = s."regNo"
        where s."authUserId" is not null
      union all
      select email, "authUserId"::text from "Teacher" where "authUserId" is not null
      union all
      select email, "authUserId"::text from "Admin" where "authUserId" is not null`;
    const devices = await tx.$queryRaw<{ email: string; token: string }[]>`
      select coalesce(c.email, t.email) as email, d."expoPushToken" as token
      from "Device" d
      left join "Student" s on s.id = d."studentId" left join "Contact" c on c."regNo" = s."regNo"
      left join "Teacher" t on t.id = d."teacherId"`;

    await tx.$executeRawUnsafe(`TRUNCATE ${APP_TABLES.map((t) => `"${t}"`).join(', ')} CASCADE`);

    await tx.contact.createMany({ data: students.map((s) => ({ id: s.contactId, regNo: s.regNo, email: s.email, phone: s.phone })) });
    await tx.student.createMany({
      data: students.map((s) => ({ id: s.id, regNo: s.regNo, name: s.name, branch: BRANCH, semester: SEMESTER })),
    });
    await tx.teacher.createMany({ data: teachers.map((t) => ({ id: t.id, name: t.name, email: t.email, department: BRANCH })) });
    if (demoAdminEmail) await tx.admin.create({ data: { id: demoAdminId, name: 'Demo Admin', email: demoAdminEmail } });
    await tx.subject.createMany({ data: subjects.map((s) => ({ id: s.id, code: s.code, name: s.name, type: s.type, credits: s.credits })) });
    await tx.section.create({ data: { id: classSectionId, name: CLASS_SECTION, type: 'class', strength: students.length } });
    await tx.section.createMany({
      data: (['B1', 'B2'] as const).map((b) => ({
        id: batchId[b],
        name: BATCHES[b],
        type: 'labBatch' as const,
        strength: students.filter((s) => s.batch === b).length,
        parentSectionId: classSectionId,
      })),
    });
    await tx.enrollment.createMany({
      data: enrollments.map(({ id, studentId, sectionId, subjectId, semester }) => ({ id, studentId, sectionId, subjectId, semester })),
    });
    await tx.timetableSlot.createMany({
      data: slots.map((s) => ({
        id: s.id, weekday: s.weekday, period: s.period, periods: s.periods, room: s.room,
        teacherId: s.teacherId, sectionId: s.sectionId, subjectId: subject(s.subject).id,
      })),
    });
    await tx.classSession.createMany({ data: sessions.map(sessionInput) });
    await tx.classSession.create({ data: sessionInput(rescheduledTo) });

    const editIds = new Set(edits.map((e) => e.row.id));
    await tx.attendanceRecord.createMany({
      data: attendance.map((a) => ({
        id: a.id, sessionId: a.sessionId, studentId: a.studentId, status: a.status,
        updatedById: editIds.has(a.id) ? editedBy : null,
        updatedAt: edits.find((e) => e.row.id === a.id)?.at ?? a.at,
      })),
    });
    await tx.auditLog.createMany({
      data: [
        ...attendance.map((a) => ({
          id: sid(`audit:seed:${a.id}`),
          actorKind: 'Seed' as const,
          entity: 'AttendanceRecord',
          entityId: a.id,
          after: { sessionId: a.sessionId, studentId: a.studentId, status: editIds.has(a.id) ? 'Absent' : a.status },
          createdAt: a.at,
        })),
        ...edits.map(({ row, at }) => ({
          id: sid(`audit:edit:${row.id}`),
          actorKind: 'Teacher' as const,
          actorTeacherId: editedBy,
          entity: 'AttendanceRecord',
          entityId: row.id,
          before: { sessionId: row.sessionId, studentId: row.studentId, status: 'Absent' },
          after: { sessionId: row.sessionId, studentId: row.studentId, status: 'Present' },
          createdAt: at,
        })),
      ],
    });
    await tx.labRecord.createMany({
      data: labRecords.map((l) => ({
        id: l.id, sessionId: l.sessionId, studentId: l.studentId, submitted: l.submitted, updatedById: l.updatedById, updatedAt: l.at,
      })),
    });
    await tx.marks.createMany({ data: marks });
    await tx.semesterResult.createMany({ data: semesterResults });
    await tx.syllabusItem.createMany({ data: syllabus });
    await tx.notification.createMany({ data: notifications });

    // Put back sign-in links and push tokens for emails that still exist.
    let relinked = 0;
    for (const link of links) {
      const st = students.find((s) => s.email === link.email);
      const te = teachers.find((t) => t.email === link.email);
      if (st) await tx.student.update({ where: { id: st.id }, data: { authUserId: link.auth } });
      else if (te) await tx.teacher.update({ where: { id: te.id }, data: { authUserId: link.auth } });
      else if (demoAdminEmail && link.email === demoAdminEmail) await tx.admin.update({ where: { id: demoAdminId }, data: { authUserId: link.auth } });
      else continue;
      relinked++;
    }
    let restoredDevices = 0;
    for (const d of devices) {
      const st = students.find((s) => s.email === d.email);
      const te = teachers.find((t) => t.email === d.email);
      if (!st && !te) continue;
      await tx.device.create({ data: { expoPushToken: d.token, studentId: st?.id ?? null, teacherId: te?.id ?? null } });
      restoredDevices++;
    }
    return { relinked, restoredDevices };
  },
  { timeout: 300_000, maxWait: 30_000 },
);

// ---------------------------------------------------------------- report (read back from the database)

const counts = {
  Contact: await prisma.contact.count(),
  Student: await prisma.student.count(),
  Teacher: await prisma.teacher.count(),
  Admin: await prisma.admin.count(),
  Subject: await prisma.subject.count(),
  Section: await prisma.section.count(),
  Enrollment: await prisma.enrollment.count(),
  TimetableSlot: await prisma.timetableSlot.count(),
  ClassSession: await prisma.classSession.count(),
  AttendanceRecord: await prisma.attendanceRecord.count(),
  LabRecord: await prisma.labRecord.count(),
  Marks: await prisma.marks.count(),
  SemesterResult: await prisma.semesterResult.count(),
  SyllabusItem: await prisma.syllabusItem.count(),
  Notification: await prisma.notification.count(),
  AuditLog: await prisma.auditLog.count(),
  Device: await prisma.device.count(),
};
const statusCounts = await prisma.classSession.groupBy({ by: ['status'], _count: true, orderBy: { status: 'asc' } });

console.log(`Seeded for ${ymd(today)} (India). Semester started ${ymd(semesterStart)}; Scheduled up to ${ymd(lastDay)}.`);
console.log(`Demo student ${demoStudent.regNo} <${maskEmail(demoStudentEmail)}>, demo teacher <${maskEmail(demoTeacherEmail)}>.`);
console.log(demoAdminEmail ? `Demo admin <${maskEmail(demoAdminEmail)}>.` : 'No DEMO_ADMIN_EMAIL in .env: no admin added, so nobody can sign in to the dashboard.');
console.log(`Kept ${kept.relinked} sign-in link(s) and ${kept.restoredDevices} push token(s).`);
console.log('Rows:', JSON.stringify(counts));
console.log('Sessions by status:', statusCounts.map((s) => `${s.status} ${s._count}`).join(', '));

// Demo student's attendance per subject, computed from the stored records with the shared calculators.
const demoRecords = await prisma.attendanceRecord.findMany({
  where: { studentId: demoStudent.id },
  select: { status: true, session: { select: { status: true, subject: { select: { code: true, name: true } } } } },
});
console.log('Demo student attendance:');
for (const sub of subjects) {
  const mine = demoRecords.filter((r) => r.session.subject.code === sub.code && sessionCounts(r.session.status));
  const count = { attended: mine.filter((r) => r.status === 'Present').length, total: mine.length };
  const pct = attendancePercent(count);
  const advice = skipAdvice(count);
  const adviceText = advice.kind === 'canSkip' ? `can skip ${advice.classes}` : advice.kind === 'mustAttend' ? `must attend ${advice.classes}` : 'no classes';
  console.log(`  ${sub.name.padEnd(10)} ${count.attended}/${count.total} = ${pct?.toFixed(2)}% ${attendanceZone(count)} (${adviceText})`);
}
const past = await prisma.semesterResult.findMany({ where: { studentId: demoStudent.id } });
const pastTotals = past.map((p) => ({ creditPoints: Number(p.creditPoints), credits: Number(p.credits) }));
console.log(
  `Demo past semesters: ${pastTotals.reduce((a, p) => a + p.creditPoints, 0)} credit points over ${pastTotals.reduce((a, p) => a + p.credits, 0)} credits, CGPA so far ${cgpa(pastTotals)}`,
);
console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
await prisma.$disconnect();
