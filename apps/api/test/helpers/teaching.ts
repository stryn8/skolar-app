// In-memory teacher-side data in place of the database. transaction() rolls back on error.
import { randomUUID } from 'node:crypto';
import type {
  AuditInput,
  LabRow,
  MarkRow,
  NotificationInput,
  SectionRow,
  SessionRow,
  SlotRow,
  StoredKey,
  StudentRow,
  SubjectRow,
  TeachingStore,
} from '../../src/teaching/store.js';

export interface Enrollment {
  studentId: string;
  subjectId: string;
  sectionId: string;
  semester: number;
}

interface Tables {
  subjects: SubjectRow[];
  sections: SectionRow[];
  slots: SlotRow[];
  students: StudentRow[];
  enrollments: Enrollment[];
  sessions: SessionRow[];
  marks: Array<MarkRow & { id: string; updatedById: string | null }>;
  labs: Array<LabRow & { id: string; updatedById: string | null }>;
  audits: AuditInput[];
  notifications: NotificationInput[];
  keys: Array<[string, StoredKey]>;
}

export class MemoryTeachingStore implements TeachingStore {
  t: Tables;
  /** Make the next saveKey throw, to test rollback. */
  failNextSaveKey = false;

  constructor(init: Partial<Tables> = {}) {
    this.t = {
      subjects: [],
      sections: [],
      slots: [],
      students: [],
      enrollments: [],
      sessions: [],
      marks: [],
      labs: [],
      audits: [],
      notifications: [],
      keys: [],
      ...init,
    };
  }

  private clone<T>(v: T): T {
    return structuredClone(v);
  }

  async session(id: string) {
    const s = this.t.sessions.find((x) => x.id === id);
    return s ? this.clone(s) : null;
  }

  async sessionsOn(date: string, who: { teacherId: string } | { classes: Array<{ subjectId: string; sectionId: string }> }) {
    return this.clone(
      this.t.sessions.filter(
        (s) =>
          s.date === date &&
          ('teacherId' in who ? s.teacherId === who.teacherId : who.classes.some((c) => c.subjectId === s.subject.id && c.sectionId === s.section.id)),
      ),
    );
  }

  async sessionsOfClass(subjectId: string, sectionId: string) {
    return this.clone(this.t.sessions.filter((s) => s.subject.id === subjectId && s.section.id === sectionId));
  }

  async movedTo(ids: string[]) {
    return this.clone(this.t.sessions.filter((s) => s.movedFromSessionId !== null && ids.includes(s.movedFromSessionId)));
  }

  async slots() {
    return this.clone(this.t.slots);
  }

  async enrolled(subjectId: string, sectionId: string) {
    const ids = new Set(this.t.enrollments.filter((e) => e.subjectId === subjectId && e.sectionId === sectionId).map((e) => e.studentId));
    return this.clone(this.t.students.filter((s) => ids.has(s.id)).sort((a, b) => a.regNo.localeCompare(b.regNo)));
  }

  async studentClasses(studentId: string, semester: number) {
    return this.t.enrollments.filter((e) => e.studentId === studentId && e.semester === semester).map(({ subjectId, sectionId }) => ({ subjectId, sectionId }));
  }

  async marks(ids: string[]) {
    return this.t.marks.filter((m) => ids.includes(m.sessionId)).map(({ sessionId, studentId, status }) => ({ sessionId, studentId, status }));
  }

  async labRecords(ids: string[]) {
    return this.t.labs.filter((l) => ids.includes(l.sessionId)).map(({ sessionId, studentId, submitted }) => ({ sessionId, studentId, submitted }));
  }

  async updateSession(id: string, patch: Partial<Pick<SessionRow, 'status' | 'room'>>) {
    const s = this.t.sessions.find((x) => x.id === id);
    if (!s) throw new Error(`no session ${id}`);
    Object.assign(s, patch);
  }

  async createSession(input: Parameters<TeachingStore['createSession']>[0]) {
    const subject = this.t.subjects.find((s) => s.id === input.subjectId);
    const section = this.t.sections.find((s) => s.id === input.sectionId);
    if (!subject || !section) throw new Error('unknown subject or section');
    if (input.movedFromSessionId && this.t.sessions.some((s) => s.movedFromSessionId === input.movedFromSessionId)) {
      throw new Error('unique movedFromSessionId');
    }
    const row: SessionRow = {
      id: randomUUID(),
      date: input.date,
      period: input.period,
      periods: input.periods,
      room: input.room,
      status: input.status,
      slotId: input.slotId,
      teacherId: input.teacherId,
      subject,
      section,
      movedFromSessionId: input.movedFromSessionId,
    };
    this.t.sessions.push(row);
    return this.clone(row);
  }

  async writeMarks(rows: MarkRow[], teacherId: string) {
    return rows.map((r) => {
      const found = this.t.marks.find((m) => m.sessionId === r.sessionId && m.studentId === r.studentId);
      if (found) {
        found.status = r.status;
        found.updatedById = teacherId;
        return { id: found.id, studentId: r.studentId };
      }
      const id = randomUUID();
      this.t.marks.push({ ...r, id, updatedById: teacherId });
      return { id, studentId: r.studentId };
    });
  }

  async writeLabRecords(rows: LabRow[], teacherId: string) {
    return rows.map((r) => {
      const found = this.t.labs.find((m) => m.sessionId === r.sessionId && m.studentId === r.studentId);
      if (found) {
        found.submitted = r.submitted;
        found.updatedById = teacherId;
        return { id: found.id, studentId: r.studentId };
      }
      const id = randomUUID();
      this.t.labs.push({ ...r, id, updatedById: teacherId });
      return { id, studentId: r.studentId };
    });
  }

  async audit(rows: AuditInput[]) {
    this.t.audits.push(...this.clone(rows));
  }

  async notify(rows: NotificationInput[]) {
    this.t.notifications.push(...this.clone(rows));
  }

  async findKey(key: string) {
    const found = this.t.keys.find(([k]) => k === key);
    return found ? this.clone(found[1]) : null;
  }

  async saveKey(key: string, value: StoredKey) {
    if (this.failNextSaveKey) {
      this.failNextSaveKey = false;
      throw new Error('simulated failure');
    }
    if (this.t.keys.some(([k]) => k === key)) throw new Error('unique key');
    this.t.keys.push([key, this.clone(value)]);
  }

  async transaction<T>(fn: (tx: TeachingStore) => Promise<T>): Promise<T> {
    const before = this.clone(this.t);
    try {
      return await fn(this);
    } catch (err) {
      this.t = before;
      throw err;
    }
  }
}
