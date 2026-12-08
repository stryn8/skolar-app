// Data access for the teacher side. Deliberately thin: every rule (ownership, status changes,
// first lab, idempotency, audit, notifications) lives in service.ts, so the database store and
// the in-memory test store only move rows.
import type { AttendanceMark, SessionStatus, SubjectType } from '@skolar/shared';

export interface SubjectRow {
  id: string;
  code: string;
  name: string;
  type: SubjectType;
}

export interface SectionRow {
  id: string;
  name: string;
}

export interface SessionRow {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  period: number;
  periods: number;
  room: string;
  status: SessionStatus;
  slotId: string | null;
  teacherId: string;
  subject: SubjectRow;
  section: SectionRow;
  movedFromSessionId: string | null;
}

export interface SlotRow {
  id: string;
  weekday: number;
  period: number;
  periods: number;
  room: string;
  subject: SubjectRow;
  section: SectionRow;
  teacher: { id: string; name: string };
}

export interface StudentRow {
  id: string;
  regNo: string;
  name: string;
}

export interface MarkRow {
  sessionId: string;
  studentId: string;
  status: AttendanceMark;
}

export interface LabRow {
  sessionId: string;
  studentId: string;
  submitted: boolean;
}

export interface NewSession {
  date: string;
  period: number;
  periods: number;
  room: string;
  status: SessionStatus;
  slotId: string | null;
  teacherId: string;
  subjectId: string;
  sectionId: string;
  movedFromSessionId: string | null;
}

export interface AuditInput {
  actorTeacherId: string;
  entity: 'ClassSession' | 'AttendanceRecord' | 'LabRecord';
  entityId: string;
  before: unknown;
  after: unknown;
}

export interface NotificationInput {
  studentId?: string;
  teacherId?: string;
  type: 'ClassCancelled' | 'ClassRescheduled' | 'ExtraClass' | 'RoomChange' | 'LowAttendance';
  title: string;
  body: string;
  data: Record<string, string>;
}

export interface StoredKey {
  teacherId: string | null;
  requestHash: string;
  response: unknown;
}

export interface TeachingStore {
  session(id: string): Promise<SessionRow | null>;
  /** Sessions on one date: a teacher's own, or those of the given subject + section pairs. */
  sessionsOn(date: string, who: { teacherId: string } | { classes: Array<{ subjectId: string; sectionId: string }> }): Promise<SessionRow[]>;
  /** Every session of one subject in one section (any status), for history and the first-lab rule. */
  sessionsOfClass(subjectId: string, sectionId: string): Promise<SessionRow[]>;
  /** Where the given sessions were moved to (sessions whose movedFromSessionId is one of these). */
  movedTo(sessionIds: string[]): Promise<SessionRow[]>;
  slots(): Promise<SlotRow[]>;
  /** Students enrolled in a subject in a section (class or lab batch), ordered by reg no. */
  enrolled(subjectId: string, sectionId: string): Promise<StudentRow[]>;
  /** A student's (subject, section) pairs for the semester. */
  studentClasses(studentId: string, semester: number): Promise<Array<{ subjectId: string; sectionId: string }>>;
  marks(sessionIds: string[]): Promise<MarkRow[]>;
  labRecords(sessionIds: string[]): Promise<LabRow[]>;

  updateSession(id: string, patch: { status?: SessionStatus; room?: string }): Promise<void>;
  createSession(input: NewSession): Promise<SessionRow>;
  /** Insert or update, one row per (session, student). */
  writeMarks(rows: MarkRow[], teacherId: string): Promise<Array<{ id: string; studentId: string }>>;
  writeLabRecords(rows: LabRow[], teacherId: string): Promise<Array<{ id: string; studentId: string }>>;
  audit(rows: AuditInput[]): Promise<void>;
  notify(rows: NotificationInput[]): Promise<void>;

  findKey(key: string): Promise<StoredKey | null>;
  saveKey(key: string, value: StoredKey): Promise<void>;

  /** Runs fn with a store bound to one database transaction. */
  transaction<T>(fn: (tx: TeachingStore) => Promise<T>): Promise<T>;
}
