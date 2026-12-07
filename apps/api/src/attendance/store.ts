import type { AttendanceMark, SessionStatus, SubjectType } from '@skolar/shared';

/** A subject the student is enrolled in this semester. */
export interface EnrolledSubject {
  subjectId: string;
  code: string;
  name: string;
  type: SubjectType;
  credits: number;
}

/** One class session of an enrolled subject, with this student's own mark. */
export interface StudentSession {
  sessionId: string;
  subjectId: string;
  /** YYYY-MM-DD */
  date: string;
  period: number;
  periods: number;
  room: string;
  status: SessionStatus;
  mark: AttendanceMark | null;
  /** Null when no lab record row exists for this student and session. */
  labSubmitted: boolean | null;
}

export interface AttendanceStore {
  /**
   * The student's subjects for this semester and their sessions (Scheduled ones left out),
   * each session matched by subject and the student's own section or lab batch.
   * Pass subjectId to load one subject only.
   */
  forStudent(
    studentId: string,
    semester: number,
    subjectId?: string,
  ): Promise<{ subjects: EnrolledSubject[]; sessions: StudentSession[] }>;
}
