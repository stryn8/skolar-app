// Admin dashboard API: admin role from admin data only, overview figures from per-session
// tallies, marks approval queue and release (audited, notified), masked emails everywhere.
import request from 'supertest';
import { adminOverviewSchema, adminStudentsResponseSchema, pendingMarksResponseSchema } from '@skolar/shared';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { MemoryAcademicStore } from './helpers/academics.js';
import { MemoryAdminStore } from './helpers/admin.js';
import { MemoryAttendanceStore } from './helpers/attendance.js';
import {
  FakeCodeService,
  MemoryIdentityStore,
  demoAdmin,
  demoStudent,
  demoTeacher,
  fakeCodeDeps,
  makeTestKeys,
  memoryDirectory,
  signToken,
  type TestKeys,
} from './helpers/auth.js';
import { MemoryTeachingStore } from './helpers/teaching.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const S1 = demoStudent().studentId;
const S2 = id(102);
const S3 = id(103);
const ADMIN = demoAdmin().adminId;
const TEACHER = demoTeacher().teacherId;

const TA = { id: id(1), code: 'DM701', name: 'Theory A', type: 'theory' as const, credits: 3 };
const TB = { id: id(2), code: 'DM702', name: 'Theory B', type: 'theory' as const, credits: 3 };
const OLD = { id: id(3), code: 'DM601', name: 'Old Subject', type: 'theory' as const, credits: 3 };

// 2026-12-08 10:00 in India.
const NOW = Date.parse('2026-12-08T04:30:00Z');

let keys: TestKeys;
let admin: MemoryAdminStore;
let academics: MemoryAcademicStore;
let codes: FakeCodeService;
let app: ReturnType<typeof createApp>;

const as = async (email: string) => `Bearer ${await signToken(keys, { email })}`;

beforeAll(async () => {
  keys = await makeTestKeys();
});

beforeEach(() => {
  admin = new MemoryAdminStore();
  Object.assign(admin.t, {
    subjects: [TA, TB, OLD],
    sections: ['IT-7A'],
    students: [
      { id: S1, regNo: '9900000001', name: 'Demo Student', branch: 'IT', semester: 7, email: 'student@example.com' },
      { id: S2, regNo: '9900000002', name: 'Second', branch: 'IT', semester: 7, email: 'second.person@example.com' },
      { id: S3, regNo: '9900000003', name: 'Third', branch: 'IT', semester: 7, email: 'third@example.com' },
    ],
    teachers: [{ id: TEACHER, name: 'Demo Teacher', department: 'IT', email: 'teacher@example.com' }],
    slots: [
      { teacherId: TEACHER, teacher: 'Demo Teacher', subjectId: TA.id, section: 'IT-7A' },
      { teacherId: TEACHER, teacher: 'Demo Teacher', subjectId: TA.id, section: 'IT-7A' },
      { teacherId: TEACHER, teacher: 'Demo Teacher', subjectId: TB.id, section: 'IT-7A' },
    ],
    enrollments: [
      { enrollmentId: id(501), studentId: S1, subjectId: TA.id, section: 'IT-7A' },
      { enrollmentId: id(502), studentId: S2, subjectId: TA.id, section: 'IT-7A' },
      { enrollmentId: id(503), studentId: S3, subjectId: TA.id, section: 'IT-7A' },
      { enrollmentId: id(504), studentId: S1, subjectId: TB.id, section: 'IT-7A' },
      { enrollmentId: id(505), studentId: S2, subjectId: TB.id, section: 'IT-7A' },
    ],
    tallies: [
      { studentId: S1, subjectId: TA.id, attended: 30, total: 40 }, // 75.00% green (edge)
      { studentId: S2, subjectId: TA.id, attended: 26, total: 40 }, // 65.00% amber (edge)
      { studentId: S3, subjectId: TA.id, attended: 20, total: 40 }, // 50% red
      { studentId: S1, subjectId: TB.id, attended: 10, total: 20 }, // 50% red
      { studentId: S2, subjectId: TB.id, attended: 20, total: 20 }, // 100% green
      { studentId: S1, subjectId: OLD.id, attended: 0, total: 40 }, // old semester: not counted
    ],
    marks: [
      { enrollmentId: id(501), subjectId: TA.id, state: 'Submitted', total: 78, grade: 'A', submittedAt: new Date('2026-12-05T06:00:00Z') },
      { enrollmentId: id(502), subjectId: TA.id, state: 'Submitted', total: 62, grade: 'B+', submittedAt: new Date('2026-12-05T06:00:00Z') },
      { enrollmentId: id(503), subjectId: TA.id, state: 'Submitted', total: null, grade: 'Ab', submittedAt: new Date('2026-12-05T06:00:00Z') },
      { enrollmentId: id(504), subjectId: TB.id, state: 'Released', total: 80, grade: 'A+', submittedAt: new Date('2026-12-01T06:00:00Z') },
      { enrollmentId: id(505), subjectId: TB.id, state: 'Draft', total: 55, grade: 'B', submittedAt: null },
    ],
    sessions: new Map([['2026-12-08', ['Held', 'Held', 'Cancelled', 'Scheduled', 'Extra']]]),
    changes: [
      { sessionId: id(701), subject: 'Theory A', section: 'IT-7A', teacher: 'Demo Teacher', status: 'Cancelled', date: '2026-12-07', period: 2, periods: 1, room: 'Room 101', slotRoom: 'Room 101', updatedAt: new Date('2026-12-06T10:00:00Z') },
      { sessionId: id(702), subject: 'Theory B', section: 'IT-7A', teacher: 'Demo Teacher', status: 'Held', date: '2026-12-08', period: 1, periods: 1, room: 'Room 104', slotRoom: 'Room 101', updatedAt: new Date('2026-12-07T10:00:00Z') },
    ],
  });

  academics = new MemoryAcademicStore({
    subjects: [TA, TB],
    enrollments: [
      { id: id(501), studentId: S1, subjectId: TA.id, sectionId: id(10), semester: 7 },
      { id: id(502), studentId: S2, subjectId: TA.id, sectionId: id(10), semester: 7 },
    ],
    teaching: [{ teacherId: TEACHER, subjectId: TA.id, sectionId: id(10) }],
    marks: [
      { enrollmentId: id(501), state: 'Submitted', components: {}, total: 78, grade: 'A' },
      { enrollmentId: id(502), state: 'Submitted', components: {}, total: 62, grade: 'B+' },
    ],
  });

  codes = new FakeCodeService();
  const identities = new MemoryIdentityStore([demoStudent(), demoTeacher(), demoAdmin()]);
  app = createApp({
    verifyToken: keys.verifyToken,
    identities,
    ...fakeCodeDeps(codes),
    directory: memoryDirectory({ '9900000001': 'student@example.com' }, ['teacher@example.com', 'admin@example.com']),
    attendance: new MemoryAttendanceStore(),
    teaching: new MemoryTeachingStore(),
    academics,
    admin,
    now: () => NOW,
  });
});

describe('admin role', () => {
  it('needs a token', async () => {
    await request(app).get('/admin/overview').expect(401);
  });

  it.each([
    ['student', 'student@example.com'],
    ['teacher', 'teacher@example.com'],
  ])('refuses a %s', async (_role, email) => {
    const auth = await as(email);
    for (const path of ['/admin/overview', '/admin/marks/pending', '/admin/students', '/admin/teachers', '/admin/subjects']) {
      await request(app).get(path).set('Authorization', auth).expect(403);
    }
    await request(app).post(`/admin/marks/${TA.id}/release`).set('Authorization', auth).expect(403);
    expect(academics.t.marks.every((m) => m.state === 'Submitted')).toBe(true);
  });

  it('comes from admin data: /me says admin, with a masked email', async () => {
    const res = await request(app).get('/me').set('Authorization', await as('admin@example.com')).expect(200);
    expect(res.body).toEqual({ role: 'admin', name: 'Demo Admin', emailHint: expect.not.stringContaining('admin@example.com') });
  });

  it('cannot use student or teacher routes', async () => {
    const auth = await as('admin@example.com');
    await request(app).get('/grades').set('Authorization', auth).expect(403);
    await request(app).get('/sessions/today').set('Authorization', auth).expect(403);
    await request(app).get('/notifications').set('Authorization', auth).expect(403);
    await request(app).get('/attendance/summary').set('Authorization', auth).expect(403);
  });

  it('gets a backup sign-in code on the email path, like a teacher', async () => {
    await request(app).post('/auth/code/request').send({ email: 'admin@example.com' }).expect(200);
    await new Promise((resolve) => setImmediate(resolve));
    expect(codes.sent).toEqual(['admin@example.com']);
  });
});

describe('GET /admin/overview', () => {
  it('counts zones per subject from current-semester tallies only', async () => {
    const res = await request(app).get('/admin/overview').set('Authorization', await as('admin@example.com')).expect(200);
    const body = adminOverviewSchema.parse(res.body);
    expect(body.today).toBe('2026-12-08');
    expect(body.counts).toEqual({ students: 3, teachers: 1, subjects: 3, sections: 1 });
    expect(body.classesToday).toEqual({ Scheduled: 1, Held: 2, Cancelled: 1, Extra: 1, Rescheduled: 0 });

    const ta = body.attendance.find((a) => a.code === 'DM701');
    expect(ta).toMatchObject({ students: 3, counted: 3, percent: 63.33, amber: 1, red: 1 });
    const tb = body.attendance.find((a) => a.code === 'DM702');
    expect(tb).toMatchObject({ students: 2, percent: 75, amber: 0, red: 1 });
    // No current enrollments: left out, and its 0/40 does not make S1 red twice.
    expect(body.attendance.map((a) => a.code)).toEqual(['DM701', 'DM702']);
  });

  it('counts each student once, by their lowest zone', async () => {
    const res = await request(app).get('/admin/overview').set('Authorization', await as('admin@example.com')).expect(200);
    // S1: green + red -> red. S2: amber + green -> amber. S3: red.
    expect(res.body.studentsAtRisk).toEqual({ amber: 1, red: 2 });
  });

  it('shows the pending marks count and the latest class changes', async () => {
    const res = await request(app).get('/admin/overview').set('Authorization', await as('admin@example.com')).expect(200);
    expect(res.body.pendingMarks).toBe(1);
    expect(res.body.recentChanges.map((c: { sessionId: string }) => c.sessionId)).toEqual([id(702), id(701)]);
  });
});

describe('marks approval', () => {
  it('lists subjects with submitted marks, with grade spread and average (absent left out)', async () => {
    const res = await request(app).get('/admin/marks/pending').set('Authorization', await as('admin@example.com')).expect(200);
    const { subjects } = pendingMarksResponseSchema.parse(res.body);
    expect(subjects).toHaveLength(1);
    expect(subjects[0]).toMatchObject({
      code: 'DM701',
      teachers: ['Demo Teacher'],
      submitted: 3,
      enrolled: 3,
      draft: 0,
      grades: { A: 1, 'B+': 1, Ab: 1 },
      average: 70,
      submittedAt: '2026-12-05T06:00:00.000Z',
    });
  });

  it('releases, audits the admin as the actor, and tells students and the teacher', async () => {
    const res = await request(app).post(`/admin/marks/${TA.id}/release`).set('Authorization', await as('admin@example.com')).expect(200);
    expect(res.body).toEqual({ released: 2 });
    expect(academics.t.marks.map((m) => m.state)).toEqual(['Released', 'Released']);
    expect(academics.t.audits).toHaveLength(2);
    expect(academics.t.audits[0]).toMatchObject({ actorTeacherId: null, actorAdminId: ADMIN, before: { state: 'Submitted' }, after: { state: 'Released' } });
    expect(academics.t.notifications.filter((n) => n.type === 'GradeReleased')).toHaveLength(3);

    const again = await request(app).post(`/admin/marks/${TA.id}/release`).set('Authorization', await as('admin@example.com')).expect(200);
    expect(again.body).toEqual({ released: 0 });
    expect(academics.t.audits).toHaveLength(2);
  });

  it('checks the subject id', async () => {
    const auth = await as('admin@example.com');
    await request(app).post('/admin/marks/not-a-uuid/release').set('Authorization', auth).expect(400);
    await request(app).post(`/admin/marks/${id(999)}/release`).set('Authorization', auth).expect(404);
  });
});

describe('lists', () => {
  it('students: masked emails, overall from current subjects, lowest zone', async () => {
    const res = await request(app).get('/admin/students').set('Authorization', await as('admin@example.com')).expect(200);
    const { students } = adminStudentsResponseSchema.parse(res.body);
    const json = JSON.stringify(students);
    for (const email of ['student@example.com', 'second.person@example.com', 'third@example.com']) expect(json).not.toContain(email);
    expect(students[0]).toMatchObject({ regNo: '9900000001', overall: 66.67, lowestZone: 'red' });
    expect(students[1]).toMatchObject({ regNo: '9900000002', overall: 76.67, lowestZone: 'amber' });
  });

  it('teachers and subjects', async () => {
    const auth = await as('admin@example.com');
    const t = await request(app).get('/admin/teachers').set('Authorization', auth).expect(200);
    expect(t.body.teachers[0]).toMatchObject({ name: 'Demo Teacher', subjects: ['DM701', 'DM702'], weeklyClasses: 3 });
    expect(t.body.teachers[0].emailHint).not.toBe('teacher@example.com');
    const s = await request(app).get('/admin/subjects').set('Authorization', auth).expect(200);
    expect(s.body.subjects.find((x: { code: string }) => x.code === 'DM701')).toMatchObject({ students: 3, sections: ['IT-7A'], teachers: ['Demo Teacher'] });
  });
});
