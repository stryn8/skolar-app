// In-memory AdminStore: plain arrays the tests fill in directly.
import type { SessionStatus } from '@skolar/shared';
import type {
  AdminStore,
  AdminSubjectRow,
  AttendanceTally,
  ChangedSession,
  CurrentEnrollment,
  MarksRow,
  SlotRow,
  StudentRow,
  TeacherRow,
} from '../../src/admin/store.js';

export class MemoryAdminStore implements AdminStore {
  t = {
    subjects: [] as AdminSubjectRow[],
    enrollments: [] as CurrentEnrollment[],
    tallies: [] as AttendanceTally[],
    changes: [] as ChangedSession[],
    marks: [] as MarksRow[],
    students: [] as StudentRow[],
    teachers: [] as TeacherRow[],
    slots: [] as SlotRow[],
    sections: [] as string[],
    /** date -> statuses of that day's classes */
    sessions: new Map<string, SessionStatus[]>(),
    syllabus: new Map<string, number>(),
  };

  async counts() {
    return { students: this.t.students.length, teachers: this.t.teachers.length, subjects: this.t.subjects.length, sections: this.t.sections.length };
  }
  async sessionStatusesOn(date: string) {
    return this.t.sessions.get(date) ?? [];
  }
  async subjects() {
    return this.t.subjects;
  }
  async currentEnrollments() {
    return this.t.enrollments;
  }
  async attendanceTallies() {
    return this.t.tallies;
  }
  async changedSessions(limit: number) {
    return [...this.t.changes].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()).slice(0, limit);
  }
  async marks() {
    return this.t.marks;
  }
  async students() {
    return this.t.students;
  }
  async teachers() {
    return this.t.teachers;
  }
  async slots() {
    return this.t.slots;
  }
  async syllabusCounts() {
    return this.t.syllabus;
  }
}
