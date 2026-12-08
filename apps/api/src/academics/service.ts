// Rules for syllabus, grades, marks, notifications and devices. Order in every route:
// token, role (in the router), then ownership (here).
import {
  GRADE_POINTS,
  GRADES,
  MARK_PARTS,
  MARK_PART_LABELS,
  cgpa,
  cgpaToPercentage,
  gradeForComponents,
  isAbsent,
  marksTotal,
  semesterTotals,
  sgpa,
  type Grade,
  type GradesResponse,
  type MarkComponents,
  type MarksBatch,
  type MarksSheet,
  type TeacherMarksList,
  type NotificationsResponse,
  type SubjectGrade,
  type SyllabusResponse,
} from '@skolar/shared';
import { HttpError } from '../lib/http-error.js';
import type { AcademicStore, MarkRow, Recipient, SubjectInfo } from './store.js';

const notFound = () => new HttpError(404, 'not_found', 'Subject not found.');

// ---------------------------------------------------------------- syllabus

export type Viewer = { role: 'student'; studentId: string; semester: number } | { role: 'teacher'; teacherId: string };

/** Students see subjects they are enrolled in; teachers the subjects they teach. Others look missing. */
export async function syllabusFor(store: AcademicStore, viewer: Viewer, subjectId: string): Promise<SyllabusResponse> {
  const subject = await store.subject(subjectId);
  if (!subject) throw notFound();
  const allowed =
    viewer.role === 'student'
      ? await store.isEnrolled(viewer.studentId, subjectId, viewer.semester)
      : await store.teaches(viewer.teacherId, subjectId);
  if (!allowed) throw notFound();

  const rows = (await store.syllabus(subjectId)).sort((a, b) => a.order - b.order);
  const modules: SyllabusResponse['modules'] = [];
  for (const r of rows) {
    let m = modules.find((x) => x.module === r.module);
    if (!m) modules.push((m = { module: r.module, items: [] }));
    m.items.push({ itemId: r.id, topic: r.topic, isExperiment: r.isExperiment });
  }
  modules.sort((a, b) => a.module - b.module);
  return { subject: { subjectId: subject.id, code: subject.code, name: subject.name, type: subject.type }, modules };
}

// ---------------------------------------------------------------- grades (student)

const isGrade = (g: string | null): g is Grade => g !== null && (GRADES as readonly string[]).includes(g);

function toSubjectGrade(row: MarkRow & { grade: Grade }): SubjectGrade {
  const s = row.subject;
  const components = row.components as MarkComponents;
  const parts = isAbsent(components)
    ? []
    : Object.entries(MARK_PARTS[s.type]).map(([key, max]) => ({ key, label: MARK_PART_LABELS[key] ?? key, score: components[key] ?? 0, max }));
  return {
    subjectId: s.id,
    code: s.code,
    name: s.name,
    type: s.type,
    credits: s.credits,
    grade: row.grade,
    gradePoints: GRADE_POINTS[row.grade],
    total: row.total,
    parts,
  };
}

/** Released marks only (rule 7, test T10). Draft and Submitted rows are never read past this line. */
export async function gradesFor(store: AcademicStore, studentId: string, semester: number): Promise<GradesResponse> {
  const [subjects, marks, past] = await Promise.all([
    store.enrolledSubjects(studentId, semester),
    store.studentMarks(studentId, semester),
    store.pastResults(studentId, semester),
  ]);
  const released = marks
    .filter((m): m is MarkRow & { grade: Grade } => m.state === 'Released' && isGrade(m.grade))
    .sort((a, b) => a.subject.code.localeCompare(b.subject.code));
  const current = semesterTotals(released.map((m) => ({ credits: m.subject.credits, grade: m.grade })));
  const all = [...past.map((p) => ({ creditPoints: p.creditPoints, credits: p.credits })), ...(released.length > 0 ? [current] : [])];
  const overall = cgpa(all);
  return {
    semester,
    subjects: released.map(toSubjectGrade),
    waiting: subjects.filter((s) => !released.some((r) => r.subject.id === s.id)).length,
    sgpa: released.length > 0 ? sgpa(released.map((m) => ({ credits: m.subject.credits, grade: m.grade }))) : null,
    cgpa: overall,
    percentage: overall === null ? null : cgpaToPercentage(overall),
    past: past.sort((a, b) => a.semester - b.semester).map((p) => ({ semester: p.semester, sgpa: p.sgpa, credits: p.credits })),
  };
}

// ---------------------------------------------------------------- marks entry (teacher)

async function ownSubject(store: AcademicStore, teacherId: string, subjectId: string): Promise<SubjectInfo> {
  const subject = await store.subject(subjectId);
  if (!subject) throw notFound();
  if (!(await store.teaches(teacherId, subjectId))) throw new HttpError(403, 'forbidden', 'You do not teach this subject.');
  return subject;
}

/** The teacher's subjects and how many of their students' marks are in each state. */
export async function teacherMarksList(store: AcademicStore, teacherId: string): Promise<TeacherMarksList> {
  const subjects = await store.teacherSubjects(teacherId);
  return {
    subjects: await Promise.all(
      subjects.map(async (s) => {
        const enrollments = await store.classEnrollments(teacherId, s.id);
        const marks = await store.marksOf(enrollments.map((e) => e.enrollmentId));
        const count = (state: string) => marks.filter((m) => m.state === state).length;
        return {
          subjectId: s.id,
          code: s.code,
          name: s.name,
          type: s.type,
          students: enrollments.length,
          draft: count('Draft'),
          submitted: count('Submitted'),
          released: count('Released'),
        };
      }),
    ),
  };
}

/** The marks sheet for the teacher's own classes of a subject, sorted by reg no. */
export async function marksSheet(store: AcademicStore, teacherId: string, subjectId: string): Promise<MarksSheet> {
  const subject = await ownSubject(store, teacherId, subjectId);
  const enrollments = await store.classEnrollments(teacherId, subjectId);
  const [marks, names] = await Promise.all([
    store.marksOf(enrollments.map((e) => e.enrollmentId)),
    store.studentNames(enrollments.map((e) => e.studentId)),
  ]);
  const parts: Record<string, number> = MARK_PARTS[subject.type];
  const students = enrollments.flatMap((e) => {
    const who = names.find((n) => n.id === e.studentId);
    if (!who) return [];
    const m = marks.find((x) => x.enrollmentId === e.enrollmentId);
    let components: MarkComponents | null = null;
    let total: number | null = null;
    let grade: Grade | null = null;
    if (m) {
      try {
        components = m.components as MarkComponents;
        total = marksTotal(subject.type, components);
        grade = gradeForComponents(subject.type, components);
      } catch {
        components = null; // Stored parts that no longer fit the subject type: show as not entered.
      }
    }
    return [{ studentId: e.studentId, regNo: who.regNo, name: who.name, components, total, grade, state: m?.state ?? null }];
  });
  students.sort((a, b) => a.regNo.localeCompare(b.regNo));
  return {
    subject: { subjectId: subject.id, code: subject.code, name: subject.name, type: subject.type, credits: subject.credits },
    parts: Object.entries(parts).map(([key, max]) => ({ key, label: MARK_PART_LABELS[key] ?? key, max })),
    students,
  };
}

/** Saves raw marks as Draft. Marks already sent for release cannot change here. */
export async function saveMarks(store: AcademicStore, teacherId: string, subjectId: string, batch: MarksBatch): Promise<{ saved: number }> {
  const subject = await ownSubject(store, teacherId, subjectId);
  const enrollments = await store.classEnrollments(teacherId, subjectId);
  const byStudent = new Map(enrollments.map((e) => [e.studentId, e.enrollmentId]));

  const rows = batch.entries.map((e) => {
    const enrollmentId = byStudent.get(e.studentId);
    if (!enrollmentId) throw new HttpError(400, 'not_in_class', 'A student in this list is not in your class for this subject.');
    let grade: Grade;
    let total: number | null;
    try {
      total = marksTotal(subject.type, e.components);
      grade = gradeForComponents(subject.type, e.components);
    } catch (err) {
      throw new HttpError(400, 'bad_marks', err instanceof Error ? err.message : 'These marks are not valid.');
    }
    return { enrollmentId, components: e.components, total, grade };
  });
  if (new Set(rows.map((r) => r.enrollmentId)).size !== rows.length) {
    throw new HttpError(400, 'duplicate_student', 'A student appears twice in this list.');
  }

  return store.transaction(async (tx) => {
    const existing = await tx.marksOf(rows.map((r) => r.enrollmentId));
    if (existing.some((m) => m.state !== 'Draft')) {
      throw new HttpError(409, 'marks_locked', 'Some of these marks were already sent for release and cannot be changed here.');
    }
    await tx.upsertMarks(rows);
    await tx.audit(
      rows.map((r) => ({
        actorTeacherId: teacherId,
        entityId: r.enrollmentId,
        before: existing.find((m) => m.enrollmentId === r.enrollmentId)?.components ?? null,
        after: r.components,
      })),
    );
    return { saved: rows.length };
  });
}

/** Draft to Submitted for the teacher's class; the admin releases them later. */
export async function submitMarks(store: AcademicStore, teacherId: string, subjectId: string, at: Date): Promise<{ submitted: number }> {
  await ownSubject(store, teacherId, subjectId);
  const enrollments = await store.classEnrollments(teacherId, subjectId);
  const moved = await store.moveState(
    enrollments.map((e) => e.enrollmentId),
    'Draft',
    'Submitted',
    at,
  );
  return { submitted: moved.length };
}

/** Admin step (a script in the prototype): Submitted to Released, then tell students and teachers. */
/** Submitted to Released for every class of the subject. adminId null: the release script. */
export async function releaseMarks(
  store: AcademicStore,
  subjectId: string,
  at: Date,
  adminId: string | null = null,
): Promise<{ released: number }> {
  const subject = await store.subject(subjectId);
  if (!subject) throw notFound();
  return store.transaction(async (tx) => {
    const enrollments = await tx.subjectEnrollments(subjectId);
    const moved = await tx.moveState(
      enrollments.map((e) => e.enrollmentId),
      'Submitted',
      'Released',
      at,
    );
    if (moved.length === 0) return { released: 0 };
    await tx.audit(
      moved.map((enrollmentId) => ({
        actorTeacherId: null,
        actorAdminId: adminId,
        entityId: enrollmentId,
        before: { state: 'Submitted' },
        after: { state: 'Released' },
      })),
    );
    const students = await tx.studentsOf(moved);
    const teachers = await tx.teachersOf(subjectId);
    const data = { subjectId };
    await tx.notify([
      ...students.map((studentId) => ({
        studentId,
        type: 'GradeReleased' as const,
        title: 'Grade released',
        body: `${subject.name} marks are out. Open Grades to see them.`,
        data,
      })),
      ...teachers.map((teacherId) => ({
        teacherId,
        type: 'GradeReleased' as const,
        title: 'Marks released',
        body: `${subject.name} marks are now visible to students.`,
        data,
      })),
    ]);
    return { released: moved.length };
  });
}

// ---------------------------------------------------------------- notifications and devices

const asData = (v: unknown): Record<string, string> | null =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string'))
    : null;

export async function notificationsFor(store: AcademicStore, who: Recipient): Promise<NotificationsResponse> {
  const [rows, unread] = await Promise.all([store.notifications(who, 50), store.unreadCount(who)]);
  return {
    notifications: rows.map((r) => ({
      notificationId: r.id,
      type: r.type,
      title: r.title,
      body: r.body,
      data: asData(r.data),
      createdAt: r.createdAt.toISOString(),
      read: r.readAt !== null,
    })),
    unread,
  };
}

export async function markRead(store: AcademicStore, who: Recipient, ids: string[] | undefined, at: Date): Promise<{ unread: number }> {
  await store.markRead(who, ids, at);
  return { unread: await store.unreadCount(who) };
}
