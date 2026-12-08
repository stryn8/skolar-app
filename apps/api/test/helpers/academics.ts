// In-memory phase 8 data in place of the database. transaction() rolls back on throw.
import { randomUUID } from 'node:crypto';
import type { MarksState } from '@skolar/shared';
import type {
  AcademicStore,
  ClassEnrollment,
  MarksAudit,
  NewMarks,
  NewNotification,
  NotificationRow,
  PastResult,
  Recipient,
  SubjectInfo,
  SyllabusRow,
} from '../../src/academics/store.js';

export interface EnrollmentRow {
  id: string;
  studentId: string;
  subjectId: string;
  sectionId: string;
  semester: number;
}

export interface MarksRecord {
  enrollmentId: string;
  state: MarksState;
  components: unknown;
  total: number | null;
  grade: string | null;
}

export interface StoredNotification extends NotificationRow {
  studentId?: string;
  teacherId?: string;
}

interface Tables {
  subjects: SubjectInfo[];
  syllabus: Array<SyllabusRow & { subjectId: string }>;
  enrollments: EnrollmentRow[];
  /** Which teacher takes which subject for which section. */
  teaching: Array<{ teacherId: string; subjectId: string; sectionId: string }>;
  marks: MarksRecord[];
  past: Array<PastResult & { studentId: string }>;
  notifications: StoredNotification[];
  devices: Array<{ token: string; studentId?: string; teacherId?: string }>;
  audits: MarksAudit[];
  students: Array<{ id: string; regNo: string; name: string }>;
}

const matches = (who: Recipient, n: { studentId?: string; teacherId?: string }) =>
  'studentId' in who ? n.studentId === who.studentId : n.teacherId === who.teacherId;

export class MemoryAcademicStore implements AcademicStore {
  t: Tables;
  constructor(init: Partial<Tables> = {}) {
    this.t = {
      subjects: [],
      syllabus: [],
      enrollments: [],
      teaching: [],
      marks: [],
      past: [],
      notifications: [],
      devices: [],
      audits: [],
      students: [],
      ...init,
    };
  }

  async subject(id: string) {
    return this.t.subjects.find((s) => s.id === id) ?? null;
  }
  async isEnrolled(studentId: string, subjectId: string, semester: number) {
    return this.t.enrollments.some((e) => e.studentId === studentId && e.subjectId === subjectId && e.semester === semester);
  }
  async teaches(teacherId: string, subjectId: string) {
    return this.t.teaching.some((x) => x.teacherId === teacherId && x.subjectId === subjectId);
  }
  async syllabus(subjectId: string) {
    return this.t.syllabus.filter((s) => s.subjectId === subjectId);
  }
  async enrolledSubjects(studentId: string, semester: number) {
    const ids = this.t.enrollments.filter((e) => e.studentId === studentId && e.semester === semester).map((e) => e.subjectId);
    return this.t.subjects.filter((s) => ids.includes(s.id));
  }
  async studentMarks(studentId: string, semester: number) {
    return this.t.marks.flatMap((m) => {
      const e = this.t.enrollments.find((x) => x.id === m.enrollmentId);
      const subject = e && this.t.subjects.find((s) => s.id === e.subjectId);
      if (!e || !subject || e.studentId !== studentId || e.semester !== semester) return [];
      return [{ ...m, studentId, subject }];
    });
  }
  async pastResults(studentId: string, beforeSemester: number) {
    return this.t.past.filter((p) => p.studentId === studentId && p.semester < beforeSemester);
  }
  async teacherSubjects(teacherId: string) {
    const ids = new Set(this.t.teaching.filter((x) => x.teacherId === teacherId).map((x) => x.subjectId));
    return this.t.subjects.filter((s) => ids.has(s.id)).sort((a, b) => a.code.localeCompare(b.code));
  }
  async studentNames(ids: string[]) {
    return this.t.students.filter((s) => ids.includes(s.id));
  }
  async classEnrollments(teacherId: string, subjectId: string): Promise<ClassEnrollment[]> {
    const sections = this.t.teaching.filter((x) => x.teacherId === teacherId && x.subjectId === subjectId).map((x) => x.sectionId);
    return this.t.enrollments
      .filter((e) => e.subjectId === subjectId && sections.includes(e.sectionId))
      .map((e) => ({ enrollmentId: e.id, studentId: e.studentId }));
  }
  async subjectEnrollments(subjectId: string) {
    return this.t.enrollments.filter((e) => e.subjectId === subjectId).map((e) => ({ enrollmentId: e.id, studentId: e.studentId }));
  }
  async marksOf(ids: string[]) {
    return this.t.marks.filter((m) => ids.includes(m.enrollmentId)).map(({ enrollmentId, state, components }) => ({ enrollmentId, state, components }));
  }
  async upsertMarks(rows: NewMarks[]) {
    for (const r of rows) {
      const found = this.t.marks.find((m) => m.enrollmentId === r.enrollmentId);
      if (found) Object.assign(found, r);
      else this.t.marks.push({ ...r, state: 'Draft' });
    }
  }
  async moveState(ids: string[], from: MarksState, to: MarksState) {
    const moved = this.t.marks.filter((m) => ids.includes(m.enrollmentId) && m.state === from);
    for (const m of moved) m.state = to;
    return moved.map((m) => m.enrollmentId);
  }
  async teachersOf(subjectId: string) {
    return [...new Set(this.t.teaching.filter((x) => x.subjectId === subjectId).map((x) => x.teacherId))];
  }
  async studentsOf(ids: string[]) {
    return [...new Set(this.t.enrollments.filter((e) => ids.includes(e.id)).map((e) => e.studentId))];
  }
  async notifications(who: Recipient, limit: number) {
    return this.t.notifications
      .filter((n) => matches(who, n))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
  async unreadCount(who: Recipient) {
    return this.t.notifications.filter((n) => matches(who, n) && n.readAt === null).length;
  }
  async markRead(who: Recipient, ids: string[] | undefined, at: Date) {
    for (const n of this.t.notifications) {
      if (matches(who, n) && n.readAt === null && (!ids || ids.includes(n.id))) n.readAt = at;
    }
  }
  async notify(rows: NewNotification[]) {
    for (const r of rows) this.t.notifications.push({ ...r, id: randomUUID(), createdAt: new Date(), readAt: null });
  }
  async saveDevice(who: Recipient, token: string) {
    this.t.devices = this.t.devices.filter((d) => d.token !== token);
    this.t.devices.push({ token, ...who });
  }
  async audit(rows: MarksAudit[]) {
    this.t.audits.push(...rows);
  }
  async transaction<T>(fn: (tx: AcademicStore) => Promise<T>): Promise<T> {
    const saved = structuredClone(this.t);
    try {
      return await fn(this);
    } catch (err) {
      this.t = saved;
      throw err;
    }
  }
}
