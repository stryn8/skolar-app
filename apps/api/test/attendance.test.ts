import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { attendanceSummarySchema, subjectDetailSchema, type AttendanceMark, type SessionStatus } from '@skolar/shared';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import type { EnrolledSubject, StudentSession } from '../src/attendance/store.js';
import { MemoryAttendanceStore } from './helpers/attendance.js';
import { MemoryTeachingStore } from './helpers/teaching.js';
import { MemoryAcademicStore } from './helpers/academics.js';
import { MemoryAdminStore } from './helpers/admin.js';
import {
  MemoryIdentityStore,
  demoStudent,
  demoTeacher,
  fakeCodeDeps,
  makeTestKeys,
  signToken,
  type TestKeys,
} from './helpers/auth.js';

const subject = (n: number, code: string, type: EnrolledSubject['type'] = 'theory'): EnrolledSubject => ({
  subjectId: `00000000-0000-4000-8000-00000000000${n}`,
  code,
  name: `Subject ${code}`,
  type,
  credits: type === 'lab' ? 1.5 : 3,
});
const A = subject(1, 'T1');
const B = subject(2, 'T2');
const C = subject(3, 'T3');
const LAB = subject(4, 'L1', 'lab');
const PROJECT = subject(5, 'P1', 'project');
const NOT_MINE = subject(6, 'X1');

let day = 0;
/** `attended` Present and `total - attended` Absent held sessions, one per day from 2026-11-01. */
function held(sub: EnrolledSubject, attended: number, total: number): StudentSession[] {
  return Array.from({ length: total }, (_, i) => session(sub, 'Held', i < attended ? 'Present' : 'Absent'));
}
function session(sub: EnrolledSubject, status: SessionStatus, mark: AttendanceMark | null, labSubmitted: boolean | null = null) {
  day += 1;
  const date = new Date(Date.UTC(2026, 10, 1) + day * 86_400_000).toISOString().slice(0, 10);
  return { sessionId: randomUUID(), subjectId: sub.subjectId, date, period: 1, periods: 1, room: 'R1', status, mark, labSubmitted };
}

let keys: TestKeys;
let app: ReturnType<typeof createApp>;
let labSessions: StudentSession[];

beforeAll(async () => {
  keys = await makeTestKeys();
});

beforeEach(() => {
  day = 0;
  labSessions = [
    session(LAB, 'Held', 'Present', null), // first lab: no record to hand in
    session(LAB, 'Held', 'Present', true),
    session(LAB, 'Cancelled', null),
    session(LAB, 'Held', 'Absent', null), // no lab record row: shown as not submitted
    session(LAB, 'Rescheduled', null),
    session(LAB, 'Extra', 'Present', false),
  ];
  const other = { ...demoStudent(), studentId: '33333333-3333-4333-8333-333333333333', email: 'other@example.com', regNo: '9900000002' };
  const attendance = new MemoryAttendanceStore({
    [demoStudent().studentId]: {
      semester: 7,
      subjects: [A, B, C, LAB, PROJECT],
      sessions: [
        ...held(A, 3, 4), // exactly 75.00
        ...held(B, 13, 20), // exactly 65.00
        ...held(C, 20, 36), // 55.56
        session(C, 'Held', null), // held but not marked yet: not counted
        ...labSessions,
      ],
    },
    [other.studentId]: { semester: 7, subjects: [A, NOT_MINE], sessions: held(A, 0, 10) },
  });
  app = createApp({
    verifyToken: keys.verifyToken,
    identities: new MemoryIdentityStore([demoStudent(), demoTeacher(), other]),
    ...fakeCodeDeps(),
    attendance,
    teaching: new MemoryTeachingStore(), academics: new MemoryAcademicStore(), admin: new MemoryAdminStore(),
  });
});

const get = async (path: string, email = 'student@example.com') =>
  request(app)
    .get(path)
    .set('Authorization', `Bearer ${await signToken(keys, { email })}`);

describe('GET /attendance/summary', () => {
  it('builds every subject from its sessions, with zone, skip advice and eligibility', async () => {
    const res = await get('/attendance/summary');
    expect(res.status).toBe(200);
    const body = attendanceSummarySchema.parse(res.body);
    const bySubject = Object.fromEntries(body.subjects.map((s) => [s.code, s]));

    // T9: exactly 75.00 is green, exactly 65.00 is amber.
    expect(bySubject.T1).toMatchObject({ attended: 3, total: 4, percent: 75, zone: 'green', eligibility: 'eligible' });
    expect(bySubject.T1?.skip).toEqual({ kind: 'canSkip', classes: 0 });
    expect(bySubject.T2).toMatchObject({ attended: 13, total: 20, percent: 65, zone: 'amber', eligibility: 'condonation' });
    expect(bySubject.T2?.skip).toEqual({ kind: 'mustAttend', classes: 8 });
    // T12: below 65% is red and not eligible.
    expect(bySubject.T3).toMatchObject({ attended: 20, total: 36, percent: 55.56, zone: 'red', eligibility: 'notEligible' });
    // Cancelled and rescheduled sessions leave the total; Extra counts.
    expect(bySubject.L1).toMatchObject({ attended: 3, total: 4, percent: 75, zone: 'green' });
    // No classes yet.
    expect(bySubject.P1).toMatchObject({ attended: 0, total: 0, percent: null, zone: null, eligibility: null });
    expect(bySubject.P1?.skip).toEqual({ kind: 'noClasses' });

    expect(body.semester).toBe(7);
    expect(body.overall).toEqual({ attended: 39, total: 64, percent: 60.94, zone: 'red' });
  });

  it('T6: each student sees only their own records', async () => {
    const res = await get('/attendance/summary?studentId=11111111-1111-4111-8111-111111111111', 'other@example.com');
    expect(res.status).toBe(200);
    const body = attendanceSummarySchema.parse(res.body);
    expect(body.subjects.map((s) => s.code)).toEqual(['T1', 'X1']);
    expect(body.subjects[0]).toMatchObject({ attended: 0, total: 10 });
  });

  it('teachers are refused (403) and no token is 401', async () => {
    expect((await get('/attendance/summary', 'teacher@example.com')).status).toBe(403);
    expect((await request(app).get('/attendance/summary')).status).toBe(401);
  });
});

describe('GET /attendance/subjects/:subjectId', () => {
  it('lists the sessions behind the percentage, newest first, with lab record status', async () => {
    const res = await get(`/attendance/subjects/${LAB.subjectId}`);
    expect(res.status).toBe(200);
    const body = subjectDetailSchema.parse(res.body);
    expect(body.subject).toMatchObject({ code: 'L1', attended: 3, total: 4 });
    expect(body.sessions.map((s) => s.date)).toEqual([...labSessions].reverse().map((s) => s.date));

    const [extra, rescheduled, absent, cancelled, second, first] = body.sessions;
    expect(extra).toMatchObject({ status: 'Extra', mark: 'Present', counted: true, labRecord: false });
    expect(rescheduled).toMatchObject({ status: 'Rescheduled', mark: null, counted: false, labRecord: null });
    expect(absent).toMatchObject({ status: 'Held', mark: 'Absent', counted: true, labRecord: false });
    expect(cancelled).toMatchObject({ status: 'Cancelled', mark: null, counted: false, labRecord: null });
    expect(second).toMatchObject({ mark: 'Present', labRecord: true });
    // T11: the first lab session has no lab record.
    expect(first).toMatchObject({ mark: 'Present', labRecord: null });
  });

  it('a held session with no mark yet is listed but not counted', async () => {
    const body = subjectDetailSchema.parse((await get(`/attendance/subjects/${C.subjectId}`)).body);
    expect(body.sessions).toHaveLength(37);
    expect(body.sessions[0]).toMatchObject({ status: 'Held', mark: null, counted: false });
    expect(body.subject).toMatchObject({ attended: 20, total: 36 });
  });

  it('T6: a subject the student is not enrolled in is 404, the same as no such subject', async () => {
    const notMine = await get(`/attendance/subjects/${NOT_MINE.subjectId}`);
    const none = await get(`/attendance/subjects/${randomUUID()}`);
    expect(notMine.status).toBe(404);
    expect(none.status).toBe(404);
    expect(notMine.body).toEqual(none.body);
  });

  it('bad subject id is 400; teacher is 403', async () => {
    expect((await get('/attendance/subjects/not-a-uuid')).status).toBe(400);
    expect((await get(`/attendance/subjects/${A.subjectId}`, 'teacher@example.com')).status).toBe(403);
  });
});
