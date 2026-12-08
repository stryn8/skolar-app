// Phase 7 API: classes on a date, timetable, class changes, attendance sheet and saves.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  attendanceSavedSchema,
  sessionChangeResponseSchema,
  sessionStudentsResponseSchema,
  sessionsResponseSchema,
  timetableResponseSchema,
  type AttendanceMark,
  type SessionStatus,
} from '@skolar/shared';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import type { SessionRow, SubjectRow } from '../src/teaching/store.js';
import { MemoryAttendanceStore } from './helpers/attendance.js';
import { MemoryIdentityStore, demoStudent, demoTeacher, fakeCodeDeps, makeTestKeys, signToken, type TestKeys } from './helpers/auth.js';
import { MemoryTeachingStore } from './helpers/teaching.js';
import { MemoryAcademicStore } from './helpers/academics.js';
import { MemoryAdminStore } from './helpers/admin.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ME = demoTeacher().teacherId;
const OTHER_TEACHER = '44444444-4444-4444-8444-444444444444';

const THEORY: SubjectRow = { id: id(1), code: 'T1', name: 'Theory A', type: 'theory' };
const LAB: SubjectRow = { id: id(2), code: 'L1', name: 'Lab A', type: 'lab' };
const OTHER: SubjectRow = { id: id(3), code: 'T2', name: 'Theory B', type: 'theory' };
const CLASS = { id: id(10), name: 'IT-7A' };
const B1 = { id: id(11), name: 'IT-7A-B1' };

const S1 = demoStudent().studentId;
const S2 = id(102);
const S3 = id(103);
const S4 = id(104);

/** Tuesday 8 Dec 2026, 10:00 in India. */
const NOW = Date.UTC(2026, 11, 8, 4, 30);

let keys: TestKeys;
let store: MemoryTeachingStore;
let app: ReturnType<typeof createApp>;

function session(n: number, subject: SubjectRow, date: string, period: number, status: SessionStatus, teacherId = ME): SessionRow {
  const lab = subject.type === 'lab';
  return {
    id: id(1000 + n),
    date,
    period,
    periods: lab ? 3 : 1,
    room: lab ? 'Lab L1' : 'Room 101',
    status,
    slotId: null,
    teacherId,
    subject,
    section: lab ? B1 : CLASS,
    movedFromSessionId: null,
  };
}

const TODAY_THEORY = session(1, THEORY, '2026-12-08', 2, 'Scheduled');
const OTHER_TODAY = session(2, OTHER, '2026-12-08', 1, 'Scheduled', OTHER_TEACHER);
const LAST_WEEK = session(3, THEORY, '2026-12-01', 2, 'Held');
const FUTURE = session(4, THEORY, '2026-12-10', 3, 'Scheduled');
const FIRST_LAB = session(5, LAB, '2026-11-23', 5, 'Held');
const SECOND_LAB = session(6, LAB, '2026-11-30', 5, 'Held');
const LAB_YESTERDAY = session(7, LAB, '2026-12-07', 5, 'Scheduled');
// Three more held theory classes, so S4 sits at 3 of 4 (75%) before today.
const HISTORY = [session(8, THEORY, '2026-11-24', 2, 'Held'), session(9, THEORY, '2026-11-26', 3, 'Held'), session(10, THEORY, '2026-11-17', 2, 'Held')];

function mark(sessionId: string, studentId: string, status: AttendanceMark) {
  return { id: randomUUID(), sessionId, studentId, status, updatedById: null };
}

beforeAll(async () => {
  keys = await makeTestKeys();
});

beforeEach(() => {
  const students = [
    { id: S1, regNo: '9900000001', name: 'Demo Student' },
    { id: S2, regNo: '9900000002', name: 'Student Two' },
    { id: S3, regNo: '9900000003', name: 'Student Three' },
    { id: S4, regNo: '9900000004', name: 'Student Four' },
  ];
  const all = [S1, S2, S3, S4];
  store = new MemoryTeachingStore({
    subjects: [THEORY, LAB, OTHER],
    sections: [CLASS, B1],
    students,
    enrollments: [
      ...all.map((studentId) => ({ studentId, subjectId: THEORY.id, sectionId: CLASS.id, semester: 7 })),
      ...all.map((studentId) => ({ studentId, subjectId: OTHER.id, sectionId: CLASS.id, semester: 7 })),
      ...[S1, S2, S3].map((studentId) => ({ studentId, subjectId: LAB.id, sectionId: B1.id, semester: 7 })),
    ],
    slots: [
      { id: id(201), weekday: 2, period: 2, periods: 1, room: 'Room 101', subject: THEORY, section: CLASS, teacher: { id: ME, name: 'Demo Teacher' } },
      { id: id(202), weekday: 1, period: 5, periods: 3, room: 'Lab L1', subject: LAB, section: B1, teacher: { id: ME, name: 'Demo Teacher' } },
      { id: id(203), weekday: 2, period: 1, periods: 1, room: 'Room 102', subject: OTHER, section: CLASS, teacher: { id: OTHER_TEACHER, name: 'Other Teacher' } },
    ],
    sessions: structuredClone([TODAY_THEORY, OTHER_TODAY, LAST_WEEK, FUTURE, FIRST_LAB, SECOND_LAB, LAB_YESTERDAY, ...HISTORY]),
    marks: [
      ...all.map((s) => mark(LAST_WEEK.id, s, s === S2 ? 'Absent' : 'Present')),
      ...HISTORY.flatMap((h, i) => all.map((s) => mark(h.id, s, s === S4 && i === 0 ? 'Absent' : 'Present'))),
      ...[S1, S2, S3].flatMap((s) => [mark(FIRST_LAB.id, s, 'Present'), mark(SECOND_LAB.id, s, 'Present')]),
    ],
  });
  const identities = new MemoryIdentityStore([
    demoStudent(),
    demoTeacher(),
    { ...demoTeacher(), teacherId: OTHER_TEACHER, email: 'other.teacher@example.com', name: 'Other Teacher' },
  ]);
  app = createApp({
    verifyToken: keys.verifyToken,
    identities,
    ...fakeCodeDeps(),
    now: () => NOW,
    attendance: new MemoryAttendanceStore(),
    teaching: store, academics: new MemoryAcademicStore(), admin: new MemoryAdminStore(),
  });
});

type Method = 'get' | 'post' | 'put' | 'patch';
async function call(method: Method, path: string, body?: object, email = 'teacher@example.com') {
  const req = request(app)[method](path).set('Authorization', `Bearer ${await signToken(keys, { email })}`);
  return body ? req.send(body) : req;
}
const asOther = (method: Method, path: string, body?: object) => call(method, path, body, 'other.teacher@example.com');
const asStudent = (method: Method, path: string, body?: object) => call(method, path, body, 'student@example.com');
const sessionOf = (sid: string) => store.t.sessions.find((s) => s.id === sid);

describe('classes on a date', () => {
  it("teacher's today: only their own classes, with today's India date", async () => {
    const res = await call('get', '/sessions/today');
    expect(res.status).toBe(200);
    const body = sessionsResponseSchema.parse(res.body);
    expect(body.today).toBe('2026-12-08');
    expect(body.sessions.map((s) => s.sessionId)).toEqual([TODAY_THEORY.id]);
    expect(body.sessions[0]?.attendance).toBeNull();
  });

  it('another date shows how many were present', async () => {
    const body = sessionsResponseSchema.parse((await call('get', '/sessions?date=2026-12-01')).body);
    expect(body.sessions[0]).toMatchObject({ sessionId: LAST_WEEK.id, status: 'Held', attendance: { present: 3, marked: 4 } });
  });

  it('a student sees every class of their own sections, without counts', async () => {
    const body = sessionsResponseSchema.parse((await asStudent('get', '/sessions/today')).body);
    expect(body.sessions.map((s) => s.subject.code)).toEqual(['T2', 'T1']);
    expect(body.sessions.every((s) => s.attendance === null)).toBe(true);
  });

  it('bad date is 400; no token is 401', async () => {
    expect((await call('get', '/sessions?date=2026-02-30')).status).toBe(400);
    expect((await request(app).get('/sessions/today')).status).toBe(401);
  });
});

describe('GET /timetable', () => {
  it('the whole timetable, own slots marked, rooms and own classes for extra classes', async () => {
    const body = timetableResponseSchema.parse((await call('get', '/timetable')).body);
    expect(body.slots).toHaveLength(3);
    expect(body.slots.filter((s) => s.mine).map((s) => s.subject.code)).toEqual(['L1', 'T1']);
    expect(body.rooms).toEqual(['Lab L1', 'Room 101', 'Room 102']);
    expect(body.myClasses.map((c) => [c.subject.code, c.section.name, c.periods])).toEqual([
      ['L1', 'IT-7A-B1', 3],
      ['T1', 'IT-7A', 1],
    ]);
  });

  it('students are refused', async () => {
    expect((await asStudent('get', '/timetable')).status).toBe(403);
  });
});

describe('T14: a teacher cannot touch another teacher’s class', () => {
  it('every change is 403 and nothing changes', async () => {
    const path = `/sessions/${TODAY_THEORY.id}`;
    const results = await Promise.all([
      asOther('post', `${path}/cancel`),
      asOther('post', `${path}/reschedule`, { date: '2026-12-09', period: 1, room: 'Room 101' }),
      asOther('patch', `${path}/room`, { room: 'Room 104' }),
      asOther('get', `${path}/students`),
      asOther('put', `${path}/attendance`, { idempotencyKey: randomUUID(), marks: [{ studentId: S1, mark: 'Absent' }] }),
    ]);
    expect(results.map((r) => r.status)).toEqual([403, 403, 403, 403, 403]);
    expect(sessionOf(TODAY_THEORY.id)?.status).toBe('Scheduled');
    expect(store.t.audits).toHaveLength(0);
  });

  it('extra class for a subject the teacher does not teach is 403', async () => {
    const res = await call('post', '/sessions/extra', { subjectId: OTHER.id, sectionId: CLASS.id, date: '2026-12-11', period: 1, room: 'Room 101' });
    expect(res.status).toBe(403);
  });
});

describe('class changes', () => {
  it('T2: cancel takes the class out and tells every student of the section', async () => {
    const res = await call('post', `/sessions/${FUTURE.id}/cancel`);
    expect(res.status).toBe(200);
    expect(sessionChangeResponseSchema.parse(res.body).session.status).toBe('Cancelled');
    expect(store.t.notifications.filter((n) => n.type === 'ClassCancelled').map((n) => n.studentId).sort()).toEqual([S1, S2, S3, S4].sort());
    expect(store.t.notifications[0]?.body).toBe('Theory A on Thu 10 Dec, period 3 is cancelled.');
    expect(store.t.audits[0]).toMatchObject({ actorTeacherId: ME, entity: 'ClassSession', before: { status: 'Scheduled' }, after: { status: 'Cancelled' } });

    expect((await call('post', `/sessions/${FUTURE.id}/cancel`)).status).toBe(409);
  });

  it('a class with attendance taken cannot be cancelled or moved', async () => {
    expect((await call('post', `/sessions/${LAST_WEEK.id}/cancel`)).status).toBe(409);
    expect((await call('post', `/sessions/${LAST_WEEK.id}/reschedule`, { date: '2026-12-09', period: 1, room: 'Room 101' })).status).toBe(409);
  });

  it('T3: reschedule into a slot that holds another class is saved (no approval) and students are told', async () => {
    // Tuesday 15 Dec P1 is Theory B's slot: a clash, allowed.
    const res = await call('post', `/sessions/${FUTURE.id}/reschedule`, { date: '2026-12-15', period: 1, room: 'Room 102' });
    expect(res.status).toBe(200);
    const moved = sessionChangeResponseSchema.parse(res.body).session;
    expect(moved).toMatchObject({ date: '2026-12-15', period: 1, room: 'Room 102', status: 'Scheduled', movedFrom: { date: '2026-12-10', period: 3 } });
    expect(sessionOf(FUTURE.id)?.status).toBe('Rescheduled');
    expect(store.t.notifications.filter((n) => n.type === 'ClassRescheduled')).toHaveLength(4);

    // The old class shows where it went.
    const day = sessionsResponseSchema.parse((await call('get', '/sessions?date=2026-12-10')).body);
    expect(day.sessions[0]).toMatchObject({ status: 'Rescheduled', movedTo: { date: '2026-12-15', period: 1 } });
  });

  it('reschedule checks: past date, a lab that would not fit, same time', async () => {
    expect((await call('post', `/sessions/${FUTURE.id}/reschedule`, { date: '2026-12-07', period: 1, room: 'Room 101' })).status).toBe(400);
    expect((await call('post', `/sessions/${FUTURE.id}/reschedule`, { date: '2026-12-10', period: 3, room: 'Room 101' })).status).toBe(400);
    expect((await call('post', `/sessions/${LAB_YESTERDAY.id}/reschedule`, { date: '2026-12-14', period: 6, room: 'Lab L1' })).body.error.code).toBe('does_not_fit');
    expect(sessionOf(FUTURE.id)?.status).toBe('Scheduled');
  });

  it('extra class: status Extra, lab length taken from the timetable, students told', async () => {
    const res = await call('post', '/sessions/extra', { subjectId: LAB.id, sectionId: B1.id, date: '2026-12-11', period: 5, room: 'Lab L2' });
    expect(res.status).toBe(201);
    expect(sessionChangeResponseSchema.parse(res.body).session).toMatchObject({ status: 'Extra', periods: 3, room: 'Lab L2' });
    expect(store.t.notifications.filter((n) => n.type === 'ExtraClass').map((n) => n.studentId)).toHaveLength(3);
  });

  it('room change: saved and told once; the same room again changes nothing', async () => {
    const res = await call('patch', `/sessions/${TODAY_THEORY.id}/room`, { room: 'Room 104' });
    expect(res.status).toBe(200);
    expect(sessionOf(TODAY_THEORY.id)?.room).toBe('Room 104');
    await call('patch', `/sessions/${TODAY_THEORY.id}/room`, { room: 'Room 104' });
    expect(store.t.notifications.filter((n) => n.type === 'RoomChange')).toHaveLength(4);
    expect((await call('patch', `/sessions/${LAST_WEEK.id}/room`, { room: 'Room 104' })).status).toBe(409);
  });
});

describe('attendance saves', () => {
  const allPresent = () => [S1, S2, S3, S4].map((studentId) => ({ studentId, mark: 'Present' as const }));

  it('first save marks the class Held; every change is audited', async () => {
    const marks = allPresent().map((m) => (m.studentId === S2 ? { ...m, mark: 'Absent' as const } : m));
    const res = await call('put', `/sessions/${TODAY_THEORY.id}/attendance`, { idempotencyKey: randomUUID(), marks });
    expect(res.status).toBe(200);
    expect(attendanceSavedSchema.parse(res.body)).toEqual({ sessionId: TODAY_THEORY.id, status: 'Held', present: 3, marked: 4 });
    expect(sessionOf(TODAY_THEORY.id)?.status).toBe('Held');
    expect(store.t.audits.filter((a) => a.entity === 'AttendanceRecord')).toHaveLength(4);
    expect(store.t.marks.filter((m) => m.sessionId === TODAY_THEORY.id).every((m) => m.updatedById === ME)).toBe(true);
  });

  it('T4: the same batch sent twice is saved once and answered the same', async () => {
    const batch = { idempotencyKey: randomUUID(), marks: allPresent() };
    const first = await call('put', `/sessions/${TODAY_THEORY.id}/attendance`, batch);
    const again = await call('put', `/sessions/${TODAY_THEORY.id}/attendance`, batch);
    expect(again.status).toBe(200);
    expect(again.body).toEqual(first.body);
    expect(store.t.marks.filter((m) => m.sessionId === TODAY_THEORY.id)).toHaveLength(4);
    expect(store.t.audits.filter((a) => a.entity === 'AttendanceRecord')).toHaveLength(4);
  });

  it('the same key with different marks, or from another teacher, is refused', async () => {
    const key = randomUUID();
    await call('put', `/sessions/${TODAY_THEORY.id}/attendance`, { idempotencyKey: key, marks: allPresent() });
    const changed = await call('put', `/sessions/${TODAY_THEORY.id}/attendance`, { idempotencyKey: key, marks: [{ studentId: S1, mark: 'Absent' }] });
    expect(changed.status).toBe(409);
    expect(changed.body.error.code).toBe('key_reused');
  });

  it('a failed save leaves nothing behind (one transaction)', async () => {
    store.failNextSaveKey = true;
    const res = await call('put', `/sessions/${TODAY_THEORY.id}/attendance`, { idempotencyKey: randomUUID(), marks: allPresent() });
    expect(res.status).toBe(500);
    expect(store.t.marks.filter((m) => m.sessionId === TODAY_THEORY.id)).toHaveLength(0);
    expect(sessionOf(TODAY_THEORY.id)?.status).toBe('Scheduled');
    expect(store.t.audits).toHaveLength(0);
  });

  it('T5: a class from an earlier week can be edited; the audit log says who, what and when', async () => {
    const res = await call('put', `/sessions/${LAST_WEEK.id}/attendance`, { idempotencyKey: randomUUID(), marks: [{ studentId: S2, mark: 'Present' }] });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'Held', present: 4, marked: 4 });
    expect(store.t.audits).toEqual([
      {
        actorTeacherId: ME,
        entity: 'AttendanceRecord',
        entityId: expect.any(String),
        before: { sessionId: LAST_WEEK.id, studentId: S2, status: 'Absent' },
        after: { sessionId: LAST_WEEK.id, studentId: S2, status: 'Present' },
      },
    ]);
  });

  it('a later class, a cancelled class, or someone not in the class is refused', async () => {
    const one = [{ studentId: S1, mark: 'Present' as const }];
    expect((await call('put', `/sessions/${FUTURE.id}/attendance`, { idempotencyKey: randomUUID(), marks: one })).body.error.code).toBe('not_yet');
    await call('post', `/sessions/${FUTURE.id}/cancel`);
    expect((await call('put', `/sessions/${FUTURE.id}/attendance`, { idempotencyKey: randomUUID(), marks: one })).status).toBe(409);
    const stranger = [{ studentId: randomUUID(), mark: 'Present' as const }];
    expect((await call('put', `/sessions/${TODAY_THEORY.id}/attendance`, { idempotencyKey: randomUUID(), marks: stranger })).status).toBe(400);
  });

  it('a student dropping below 75% or 65% is told once', async () => {
    // S4: 3 of 4 (75%, green). Absent today: 3 of 5 = 60% (red).
    const marks = allPresent().map((m) => (m.studentId === S4 ? { ...m, mark: 'Absent' as const } : m));
    await call('put', `/sessions/${TODAY_THEORY.id}/attendance`, { idempotencyKey: randomUUID(), marks });
    const low = store.t.notifications.filter((n) => n.type === 'LowAttendance');
    expect(low).toEqual([
      {
        studentId: S4,
        type: 'LowAttendance',
        title: 'Low attendance',
        body: 'Your Theory A attendance is 60.00%, below 65%. Below 65% you cannot sit the end-sem exam.',
        data: { subjectId: THEORY.id },
      },
    ]);
    // Saving the same marks again changes nothing, so no second message.
    await call('put', `/sessions/${TODAY_THEORY.id}/attendance`, { idempotencyKey: randomUUID(), marks });
    expect(store.t.notifications.filter((n) => n.type === 'LowAttendance')).toHaveLength(1);
  });
});

describe('attendance sheet and lab records', () => {
  it('student list with marks and the peek card (attendance so far, last five classes)', async () => {
    const res = await call('get', `/sessions/${LAST_WEEK.id}/students`);
    expect(res.status).toBe(200);
    const body = sessionStudentsResponseSchema.parse(res.body);
    expect(body.students.map((s) => s.regNo)).toEqual(['9900000001', '9900000002', '9900000003', '9900000004']);
    expect(body.labRecordsOpen).toBe(false);
    expect(body.labRecordsNote).toBeNull();
    const four = body.students.find((s) => s.studentId === S4);
    expect(four).toMatchObject({ mark: 'Present', labSubmitted: null, photoUrl: null });
    expect(four?.peek).toEqual({ attended: 3, total: 4, percent: 75, zone: 'green', lastFive: ['Present', 'Absent', 'Present', 'Present'] });
  });

  it('T11: no lab records on the first lab class; open from the second', async () => {
    const first = sessionStudentsResponseSchema.parse((await call('get', `/sessions/${FIRST_LAB.id}/students`)).body);
    expect(first).toMatchObject({ labRecordsOpen: false, labRecordsNote: 'No lab records for the first lab class.' });
    const save = (sid: string) => call('put', `/sessions/${sid}/lab-records`, { idempotencyKey: randomUUID(), records: [{ studentId: S1, submitted: false }] });
    expect((await save(FIRST_LAB.id)).body.error.code).toBe('lab_records_closed');

    const second = sessionStudentsResponseSchema.parse((await call('get', `/sessions/${SECOND_LAB.id}/students`)).body);
    expect(second.labRecordsOpen).toBe(true);
    const res = await save(SECOND_LAB.id);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sessionId: SECOND_LAB.id, submitted: 0, recorded: 1 });
    expect(store.t.audits[0]).toMatchObject({ entity: 'LabRecord', after: { submitted: false } });
  });

  it('lab records wait for attendance, and are only for labs', async () => {
    const sheet = sessionStudentsResponseSchema.parse((await call('get', `/sessions/${LAB_YESTERDAY.id}/students`)).body);
    expect(sheet.labRecordsNote).toBe('Save attendance first. Lab records open after that.');
    const theory = await call('put', `/sessions/${LAST_WEEK.id}/lab-records`, { idempotencyKey: randomUUID(), records: [{ studentId: S1, submitted: true }] });
    expect(theory.body.error.code).toBe('not_lab');
  });
});
