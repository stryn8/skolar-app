// Phase 8 API: syllabus, grades (T10), marks entry and release, notifications, devices, push.
import request from 'supertest';
import { gradesResponseSchema, marksSheetSchema, notificationsResponseSchema, syllabusResponseSchema, teacherMarksListSchema } from '@skolar/shared';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { releaseMarks } from '../src/academics/service.js';
import { createApp } from '../src/app.js';
import { expoPusher } from '../src/push/expo.js';
import { MemoryAcademicStore } from './helpers/academics.js';
import { MemoryAdminStore } from './helpers/admin.js';
import { MemoryAttendanceStore } from './helpers/attendance.js';
import { MemoryIdentityStore, demoStudent, demoTeacher, fakeCodeDeps, makeTestKeys, signToken, type TestKeys } from './helpers/auth.js';
import { MemoryTeachingStore } from './helpers/teaching.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ME = demoTeacher().teacherId;
const OTHER_TEACHER = '44444444-4444-4444-8444-444444444444';
const S1 = demoStudent().studentId;
const S2 = id(102);
const CLASS = id(10);

const T1 = { id: id(1), code: 'DM701', name: 'Theory A', type: 'theory' as const, credits: 3 };
const T2 = { id: id(2), code: 'DM702', name: 'Theory B', type: 'theory' as const, credits: 3 };
const T3 = { id: id(3), code: 'DM703', name: 'Theory C', type: 'theory' as const, credits: 4 };
const LAB = { id: id(4), code: 'DM711', name: 'Lab A', type: 'lab' as const, credits: 1.5 };
const NOT_MINE = { id: id(5), code: 'DM799', name: 'Other', type: 'theory' as const, credits: 3 };

const enr = (n: number, studentId: string, subjectId: string) => ({ id: id(500 + n), studentId, subjectId, sectionId: CLASS, semester: 7 });

let keys: TestKeys;
let store: MemoryAcademicStore;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  keys = await makeTestKeys();
});

beforeEach(() => {
  store = new MemoryAcademicStore({
    subjects: [T1, T2, T3, LAB, NOT_MINE],
    syllabus: [
      { id: id(901), subjectId: T1.id, module: 2, topic: 'Topic 2.1', isExperiment: false, order: 3 },
      { id: id(902), subjectId: T1.id, module: 1, topic: 'Topic 1.1', isExperiment: false, order: 1 },
      { id: id(903), subjectId: T1.id, module: 1, topic: 'Topic 1.2', isExperiment: false, order: 2 },
    ],
    enrollments: [enr(1, S1, T1.id), enr(2, S1, T2.id), enr(3, S1, T3.id), enr(4, S1, LAB.id), enr(5, S2, T1.id), enr(6, S2, T2.id)],
    teaching: [
      { teacherId: ME, subjectId: T1.id, sectionId: CLASS },
      { teacherId: ME, subjectId: LAB.id, sectionId: CLASS },
      { teacherId: OTHER_TEACHER, subjectId: T2.id, sectionId: CLASS },
      { teacherId: OTHER_TEACHER, subjectId: NOT_MINE.id, sectionId: CLASS },
    ],
    marks: [
      { enrollmentId: id(501), state: 'Released', components: { mid: 24, end: 38, ta: 16 }, total: 78, grade: 'A' },
      { enrollmentId: id(504), state: 'Released', components: { dayToDay: 70, finalTest: 16 }, total: 86, grade: 'A+' },
      { enrollmentId: id(502), state: 'Submitted', components: { mid: 20, end: 30, ta: 15 }, total: 65, grade: 'B+' },
      { enrollmentId: id(503), state: 'Draft', components: { mid: 10, end: 20, ta: 10 }, total: 40, grade: 'C' },
      { enrollmentId: id(506), state: 'Submitted', components: { mid: 25, end: 40, ta: 18 }, total: 83, grade: 'A+' },
    ],
    past: [
      { studentId: S1, semester: 2, credits: 56, creditPoints: 450, sgpa: 8.04 },
      { studentId: S1, semester: 1, credits: 56, creditPoints: 450, sgpa: 8.04 },
    ],
    students: [
      { id: S1, regNo: '9900000001', name: 'Demo Student' },
      { id: S2, regNo: '9900000002', name: 'Second Student' },
    ],
    notifications: [
      { id: id(801), studentId: S1, type: 'RoomChange', title: 'Room changed', body: 'b', data: { sessionId: id(700) }, createdAt: new Date('2026-12-01T03:00:00Z'), readAt: null },
      { id: id(802), studentId: S1, type: 'ClassCancelled', title: 'Class cancelled', body: 'b', data: null, createdAt: new Date('2026-12-02T03:00:00Z'), readAt: new Date('2026-12-02T04:00:00Z') },
      { id: id(803), studentId: S2, type: 'LowAttendance', title: 'Low attendance', body: 'b', data: null, createdAt: new Date('2026-12-03T03:00:00Z'), readAt: null },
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
    attendance: new MemoryAttendanceStore(),
    teaching: new MemoryTeachingStore(),
    academics: store,
    admin: new MemoryAdminStore(),
  });
});

type Method = 'get' | 'post' | 'put';
async function call(method: Method, path: string, body?: object, email = 'student@example.com') {
  const req = request(app)[method](path).set('Authorization', `Bearer ${await signToken(keys, { email })}`);
  return body ? req.send(body) : req;
}
const asTeacher = (method: Method, path: string, body?: object) => call(method, path, body, 'teacher@example.com');

describe('GET /subjects/:id/syllabus', () => {
  it('groups topics by module in order for an enrolled student', async () => {
    const res = await call('get', `/subjects/${T1.id}/syllabus`);
    expect(res.status).toBe(200);
    const body = syllabusResponseSchema.parse(res.body);
    expect(body.modules.map((m) => m.module)).toEqual([1, 2]);
    expect(body.modules[0]?.items.map((i) => i.topic)).toEqual(['Topic 1.1', 'Topic 1.2']);
  });

  it('lets the teacher of the subject read it', async () => {
    expect((await asTeacher('get', `/subjects/${T1.id}/syllabus`)).status).toBe(200);
  });

  it('hides subjects the student is not enrolled in and the teacher does not teach', async () => {
    expect((await call('get', `/subjects/${NOT_MINE.id}/syllabus`)).status).toBe(404);
    expect((await asTeacher('get', `/subjects/${T2.id}/syllabus`)).status).toBe(404);
    expect((await call('get', `/subjects/${id(999)}/syllabus`)).status).toBe(404);
  });

  it('needs a token (T15)', async () => {
    expect((await request(app).get(`/subjects/${T1.id}/syllabus`)).status).toBe(401);
  });
});

describe('GET /grades', () => {
  it('T10: shows Released marks only, never Draft or Submitted', async () => {
    const res = await call('get', '/grades');
    expect(res.status).toBe(200);
    const body = gradesResponseSchema.parse(res.body);
    expect(body.subjects.map((s) => s.code)).toEqual(['DM701', 'DM711']);
    expect(body.waiting).toBe(2);
    expect(JSON.stringify(res.body)).not.toMatch(/Submitted|Draft|B\+|"C"/);
  });

  it('gives grade points, parts, SGPA and CGPA', async () => {
    const body = gradesResponseSchema.parse((await call('get', '/grades')).body);
    const theory = body.subjects.find((s) => s.code === 'DM701');
    expect(theory).toMatchObject({ grade: 'A', gradePoints: 8, total: 78 });
    expect(theory?.parts.map((p) => [p.key, p.score, p.max])).toEqual([
      ['mid', 24, 30],
      ['end', 38, 50],
      ['ta', 16, 20],
    ]);
    // Released: 3 x 8 + 1.5 x 9 = 37.5 over 4.5 credits.
    expect(body.sgpa).toBe(8.33);
    // (900 + 37.5) / (112 + 4.5) = 8.047...
    expect(body.cgpa).toBe(8.05);
    expect(body.percentage).toBe(75.5);
    expect(body.past.map((p) => p.semester)).toEqual([1, 2]);
  });

  it('is for students only', async () => {
    expect((await asTeacher('get', '/grades')).status).toBe(403);
  });

  it('has no SGPA before anything is released', async () => {
    for (const m of store.t.marks) m.state = 'Submitted';
    const body = gradesResponseSchema.parse((await call('get', '/grades')).body);
    expect(body.subjects).toEqual([]);
    expect(body.sgpa).toBeNull();
    expect(body.cgpa).toBe(8.04);
  });
});

describe('marks entry and release', () => {
  it("lists only the teacher's subjects with how far the marks have got", async () => {
    const res = await asTeacher('get', '/marks');
    expect(res.status).toBe(200);
    const body = teacherMarksListSchema.parse(res.body);
    expect(body.subjects.map((s) => s.code)).toEqual(['DM701', 'DM711']);
    expect(body.subjects[0]).toMatchObject({ students: 2, draft: 0, submitted: 0, released: 1 });
    expect((await call('get', '/marks')).status).toBe(403);
  });

  it('shows the marks sheet with grades worked out, sorted by reg no; other subjects are refused', async () => {
    const res = await asTeacher('get', `/marks/${T1.id}`);
    expect(res.status).toBe(200);
    const sheet = marksSheetSchema.parse(res.body);
    expect(sheet.parts.map((p) => [p.key, p.max])).toEqual([['mid', 30], ['end', 50], ['ta', 20]]);
    expect(sheet.students.map((s) => s.regNo)).toEqual(['9900000001', '9900000002']);
    expect(sheet.students[0]).toMatchObject({ state: 'Released', total: 78, grade: 'A' });
    expect(sheet.students[1]).toMatchObject({ state: null, components: null, grade: null });
    expect((await asTeacher('get', `/marks/${T2.id}`)).status).toBe(403);
    expect((await call('get', `/marks/${T1.id}`)).status).toBe(403);
  });

  it('saves Draft marks with the grade worked out on the server, and audits them', async () => {
    store.t.marks = store.t.marks.filter((m) => m.enrollmentId !== id(505));
    const res = await asTeacher('put', `/marks/${T1.id}`, { entries: [{ studentId: S2, components: { mid: 24, end: 38, ta: 16 } }] });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ saved: 1 });
    expect(store.t.marks.find((m) => m.enrollmentId === id(505))).toMatchObject({ state: 'Draft', total: 78, grade: 'A' });
    expect(store.t.audits).toHaveLength(1);
  });

  it('applies the theory pass rule and absent', async () => {
    await asTeacher('put', `/marks/${T1.id}`, {
      entries: [
        { studentId: S2, components: { absent: true } },
      ],
    });
    expect(store.t.marks.find((m) => m.enrollmentId === id(505))).toMatchObject({ grade: 'Ab', total: null });
  });

  it('refuses marks for a subject the teacher does not teach (403) and bad parts (400)', async () => {
    expect((await asTeacher('put', `/marks/${T2.id}`, { entries: [{ studentId: S1, components: { mid: 1, end: 15, ta: 1 } }] })).status).toBe(403);
    const bad = await asTeacher('put', `/marks/${T1.id}`, { entries: [{ studentId: S2, components: { mid: 31, end: 15, ta: 1 } }] });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('bad_marks');
    const wrongParts = await asTeacher('put', `/marks/${LAB.id}`, { entries: [{ studentId: S1, components: { mid: 1, end: 15, ta: 1 } }] });
    expect(wrongParts.status).toBe(400);
  });

  it('cannot change marks already sent for release, and rolls back the whole batch', async () => {
    store.t.marks.push({ enrollmentId: id(505), state: 'Draft', components: { mid: 1, end: 1, ta: 1 }, total: 3, grade: 'F' });
    const res = await asTeacher('put', `/marks/${T1.id}`, {
      entries: [
        { studentId: S2, components: { mid: 20, end: 20, ta: 20 } },
        { studentId: S1, components: { mid: 20, end: 20, ta: 20 } },
      ],
    });
    expect(res.status).toBe(409);
    expect(store.t.marks.find((m) => m.enrollmentId === id(505))?.total).toBe(3);
  });

  it('submits Draft marks; students still cannot see them until released', async () => {
    store.t.marks.push({ enrollmentId: id(505), state: 'Draft', components: { mid: 20, end: 30, ta: 15 }, total: 65, grade: 'B+' });
    expect((await asTeacher('post', `/marks/${T1.id}/submit`)).body).toEqual({ submitted: 1 });
    expect(store.t.marks.find((m) => m.enrollmentId === id(505))?.state).toBe('Submitted');
    // Submitting again moves nothing; marks of other teachers' subjects are never touched.
    expect((await asTeacher('post', `/marks/${T1.id}/submit`)).body).toEqual({ submitted: 0 });
    expect(store.t.marks.find((m) => m.enrollmentId === id(503))?.state).toBe('Draft');
  });

  it('release moves Submitted to Released and tells students and the teacher', async () => {
    const { released } = await releaseMarks(store, T2.id, new Date());
    expect(released).toBe(2);
    const notes = store.t.notifications.filter((n) => n.type === 'GradeReleased');
    expect(notes.map((n) => n.studentId ?? n.teacherId).sort()).toEqual([S1, S2, OTHER_TEACHER].sort());
    const body = gradesResponseSchema.parse((await call('get', '/grades')).body);
    expect(body.subjects.map((s) => s.code)).toContain('DM702');
    expect((await releaseMarks(store, T2.id, new Date())).released).toBe(0);
  });
});

describe('notifications and devices', () => {
  it('lists my notifications newest first with the unread count', async () => {
    const body = notificationsResponseSchema.parse((await call('get', '/notifications')).body);
    expect(body.notifications.map((n) => n.notificationId)).toEqual([id(802), id(801)]);
    expect(body.unread).toBe(1);
    expect(body.notifications[1]?.data).toEqual({ sessionId: id(700) });
  });

  it('marks all read, without touching anyone else', async () => {
    expect((await call('post', '/notifications/read', {})).body).toEqual({ unread: 0 });
    expect(store.t.notifications.find((n) => n.id === id(803))?.readAt).toBeNull();
  });

  it('marks only the given ones read', async () => {
    store.t.notifications.push({ id: id(804), studentId: S1, type: 'ExtraClass', title: 't', body: 'b', data: null, createdAt: new Date(), readAt: null });
    expect((await call('post', '/notifications/read', { ids: [id(804)] })).body).toEqual({ unread: 1 });
  });

  it('registers an Expo push token and moves it when someone else signs in on the phone', async () => {
    expect((await call('post', '/devices', { expoPushToken: 'ExponentPushToken[abc]' })).status).toBe(204);
    expect((await asTeacher('post', '/devices', { expoPushToken: 'ExponentPushToken[abc]' })).status).toBe(204);
    expect(store.t.devices).toEqual([{ token: 'ExponentPushToken[abc]', teacherId: ME }]);
    expect((await call('post', '/devices', { expoPushToken: 'not-a-token' })).status).toBe(400);
  });
});

describe('Expo push sender', () => {
  const devices = (rows: Array<{ token: string; studentId: string | null; teacherId: string | null }>) => ({
    tokensFor: vi.fn(async () => rows),
    forget: vi.fn(async () => undefined),
  });

  it('sends nothing when no phone is registered', async () => {
    const fetch = vi.fn();
    await expoPusher({ devices: devices([]), fetch })([{ studentId: S1, title: 't', body: 'b', data: {} }]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends to each recipient phone and forgets unregistered ones', async () => {
    const d = devices([
      { token: 'ExponentPushToken[a]', studentId: S1, teacherId: null },
      { token: 'ExponentPushToken[b]', studentId: S2, teacherId: null },
    ]);
    const fetch = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ status: 'ok' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }] }), { status: 200 }),
    );
    await expoPusher({ devices: d, fetch })([
      { studentId: S1, title: 'A', body: 'a', data: { subjectId: T1.id } },
      { studentId: S2, title: 'B', body: 'b', data: {} },
    ]);
    const sent = JSON.parse(String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body)) as Array<{ to: string; title: string }>;
    expect(sent.map((m) => [m.to, m.title])).toEqual([
      ['ExponentPushToken[a]', 'A'],
      ['ExponentPushToken[b]', 'B'],
    ]);
    expect(d.forget).toHaveBeenCalledWith(['ExponentPushToken[b]']);
  });

  it('never throws when Expo is down', async () => {
    const log = vi.fn();
    const fetch = vi.fn(async () => {
      throw new Error('offline');
    });
    await expect(
      expoPusher({ devices: devices([{ token: 'ExponentPushToken[a]', studentId: S1, teacherId: null }]), fetch, log })([{ studentId: S1, title: 't', body: 'b', data: {} }]),
    ).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
  });
});
