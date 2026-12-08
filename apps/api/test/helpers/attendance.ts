// In-memory attendance data in place of the database.
import type { AttendanceStore, EnrolledSubject, StudentSession } from '../../src/attendance/store.js';

export interface StudentData {
  semester: number;
  subjects: EnrolledSubject[];
  sessions: StudentSession[];
}

export class MemoryAttendanceStore implements AttendanceStore {
  constructor(readonly byStudent: Record<string, StudentData> = {}) {}

  async forStudent(studentId: string, semester: number, subjectId?: string) {
    const data = this.byStudent[studentId];
    if (!data || data.semester !== semester) return { subjects: [], sessions: [] };
    const subjects = data.subjects.filter((s) => !subjectId || s.subjectId === subjectId);
    const ids = new Set(subjects.map((s) => s.subjectId));
    return { subjects, sessions: data.sessions.filter((s) => ids.has(s.subjectId) && s.status !== 'Scheduled') };
  }
}
