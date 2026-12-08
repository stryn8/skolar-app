// Data access for phase 8 (syllabus, grades, marks, notifications, devices). The Prisma version
// lives in prisma-store.ts; tests use an in-memory one. Rules live in service.ts.
import type { MarksState, NotificationType, SubjectType } from '@skolar/shared';

export interface SubjectInfo {
  id: string;
  code: string;
  name: string;
  type: SubjectType;
  credits: number;
}

export interface SyllabusRow {
  id: string;
  module: number;
  topic: string;
  isExperiment: boolean;
  order: number;
}

export interface MarkRow {
  enrollmentId: string;
  studentId: string;
  subject: SubjectInfo;
  state: MarksState;
  components: unknown;
  total: number | null;
  grade: string | null;
}

export interface PastResult {
  semester: number;
  credits: number;
  creditPoints: number;
  sgpa: number;
}

export interface ClassEnrollment {
  enrollmentId: string;
  studentId: string;
}

export interface NewMarks {
  enrollmentId: string;
  components: unknown;
  total: number | null;
  grade: string;
}

/** One student or one teacher. */
export type Recipient = { studentId: string } | { teacherId: string };

export interface NotificationRow {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: unknown;
  createdAt: Date;
  readAt: Date | null;
}

export interface NewNotification {
  studentId?: string;
  teacherId?: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, string>;
}

/** Teacher edits carry actorTeacherId, admin releases actorAdminId; neither means a script. */
export interface MarksAudit {
  actorTeacherId: string | null;
  actorAdminId?: string | null;
  entityId: string;
  before: unknown;
  after: unknown;
}

export interface AcademicStore {
  subject(id: string): Promise<SubjectInfo | null>;
  isEnrolled(studentId: string, subjectId: string, semester: number): Promise<boolean>;
  /** True when the teacher has a timetable slot or a class of this subject. */
  teaches(teacherId: string, subjectId: string): Promise<boolean>;
  syllabus(subjectId: string): Promise<SyllabusRow[]>;

  enrolledSubjects(studentId: string, semester: number): Promise<SubjectInfo[]>;
  /** Every marks row of the student's semester, whatever its state; the service filters. */
  studentMarks(studentId: string, semester: number): Promise<MarkRow[]>;
  pastResults(studentId: string, beforeSemester: number): Promise<PastResult[]>;

  /** Subjects the teacher has a timetable slot or a class of. */
  teacherSubjects(teacherId: string): Promise<SubjectInfo[]>;
  /** Reg no and name of the given students. */
  studentNames(studentIds: string[]): Promise<Array<{ id: string; regNo: string; name: string }>>;
  /** Enrollments in this subject for the sections the teacher teaches it to. */
  classEnrollments(teacherId: string, subjectId: string): Promise<ClassEnrollment[]>;
  marksOf(enrollmentIds: string[]): Promise<Array<{ enrollmentId: string; state: MarksState; components: unknown }>>;
  upsertMarks(rows: NewMarks[]): Promise<void>;
  /** Moves rows in `from` to `to`; returns the enrollment ids that moved. */
  moveState(enrollmentIds: string[], from: MarksState, to: MarksState, at: Date): Promise<string[]>;
  /** Teachers with a slot or class of the subject (told when marks are released). */
  teachersOf(subjectId: string): Promise<string[]>;
  /** Students of the given enrollments. */
  studentsOf(enrollmentIds: string[]): Promise<string[]>;
  /** All enrollments of the subject (admin release). */
  subjectEnrollments(subjectId: string): Promise<ClassEnrollment[]>;

  notifications(who: Recipient, limit: number): Promise<NotificationRow[]>;
  unreadCount(who: Recipient): Promise<number>;
  markRead(who: Recipient, ids: string[] | undefined, at: Date): Promise<void>;
  notify(rows: NewNotification[]): Promise<void>;

  saveDevice(who: Recipient, expoPushToken: string): Promise<void>;
  audit(rows: MarksAudit[]): Promise<void>;

  transaction<T>(fn: (tx: AcademicStore) => Promise<T>): Promise<T>;
}
