// Read side of the admin dashboard. The Prisma version lives in prisma-store.ts; tests use an
// in-memory one. Aggregation rules live in service.ts. Releasing marks reuses AcademicStore.
import type { MarksState, SessionStatus, SubjectType } from '@skolar/shared';

export interface AdminSubjectRow {
  id: string;
  code: string;
  name: string;
  type: SubjectType;
  credits: number;
}

/** A student's enrollment in their current semester. */
export interface CurrentEnrollment {
  enrollmentId: string;
  studentId: string;
  subjectId: string;
  section: string;
}

/** Present and counted (Held or Extra, with a mark) classes of one student in one subject. */
export interface AttendanceTally {
  studentId: string;
  subjectId: string;
  attended: number;
  total: number;
}

export interface ChangedSession {
  sessionId: string;
  subject: string;
  section: string;
  teacher: string;
  status: SessionStatus;
  date: string;
  period: number;
  periods: number;
  room: string;
  /** Room of the timetable slot it came from; null for extra classes. */
  slotRoom: string | null;
  updatedAt: Date;
}

export interface MarksRow {
  enrollmentId: string;
  subjectId: string;
  state: MarksState;
  total: number | null;
  grade: string | null;
  submittedAt: Date | null;
}

export interface StudentRow {
  id: string;
  regNo: string;
  name: string;
  branch: string;
  semester: number;
  email: string;
}

export interface TeacherRow {
  id: string;
  name: string;
  department: string;
  email: string;
}

/** A weekly timetable slot (who teaches what to whom). */
export interface SlotRow {
  teacherId: string;
  teacher: string;
  subjectId: string;
  section: string;
}

export interface AdminStore {
  counts(): Promise<{ students: number; teachers: number; subjects: number; sections: number }>;
  /** Status of every class on this date (YYYY-MM-DD). */
  sessionStatusesOn(date: string): Promise<SessionStatus[]>;
  subjects(): Promise<AdminSubjectRow[]>;
  currentEnrollments(): Promise<CurrentEnrollment[]>;
  attendanceTallies(): Promise<AttendanceTally[]>;
  /** Cancelled, rescheduled, extra and room-changed classes, newest change first. */
  changedSessions(limit: number): Promise<ChangedSession[]>;
  /** Marks rows of current-semester enrollments. */
  marks(): Promise<MarksRow[]>;
  students(): Promise<StudentRow[]>;
  teachers(): Promise<TeacherRow[]>;
  slots(): Promise<SlotRow[]>;
  /** Syllabus item count per subject id. */
  syllabusCounts(): Promise<Map<string, number>>;
}
