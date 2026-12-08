// Admin dashboard rules: everything is computed from per-session records and marks rows
// (rule 1), and emails are always masked (rule 8), even for the admin.
import {
  SESSION_STATUSES,
  attendanceZone,
  maskEmail,
  round2,
  todayInIndia,
  type AdminOverview,
  type AdminStudentsResponse,
  type AdminSubjectsResponse,
  type AdminTeachersResponse,
  type ClassChange,
  type Grade,
  type PendingMarks,
  type SessionStatus,
  type SubjectAttendanceRow,
  type Zone,
} from '@skolar/shared';
import type { AdminStore, AttendanceTally, ChangedSession } from './store.js';

const ZONE_RANK: Record<Zone, number> = { green: 0, amber: 1, red: 2 };
const lower = (a: Zone | null, b: Zone | null): Zone | null => (a === null ? b : b === null ? a : ZONE_RANK[b] > ZONE_RANK[a] ? b : a);

const percentOf = (attended: number, total: number) => (total === 0 ? null : round2((attended * 100) / total));

/** Tallies of current enrollments only (an old semester's subject is not counted again). */
function currentTallies(tallies: AttendanceTally[], enrolled: Set<string>): AttendanceTally[] {
  return tallies.filter((t) => enrolled.has(`${t.studentId}:${t.subjectId}`));
}

/** Lowest zone of each student across their subjects; students with no counted class are left out. */
function lowestZones(tallies: AttendanceTally[]): Map<string, Zone> {
  const result = new Map<string, Zone>();
  for (const t of tallies) {
    const zone = lower(result.get(t.studentId) ?? null, attendanceZone(t));
    if (zone) result.set(t.studentId, zone);
  }
  return result;
}

function toChange(s: ChangedSession): ClassChange {
  return {
    sessionId: s.sessionId,
    subject: s.subject,
    section: s.section,
    teacher: s.teacher,
    status: s.status,
    date: s.date,
    period: s.period,
    periods: s.periods,
    room: s.room,
    changedAt: s.updatedAt.toISOString(),
  };
}

export async function adminOverview(store: AdminStore, now: Date): Promise<AdminOverview> {
  const today = todayInIndia(now);
  const [counts, statuses, subjects, enrollments, tallies, changes, marks] = await Promise.all([
    store.counts(),
    store.sessionStatusesOn(today),
    store.subjects(),
    store.currentEnrollments(),
    store.attendanceTallies(),
    store.changedSessions(6),
    store.marks(),
  ]);

  const classesToday = Object.fromEntries(SESSION_STATUSES.map((s) => [s, 0])) as Record<SessionStatus, number>;
  for (const s of statuses) classesToday[s] += 1;

  const enrolled = new Set(enrollments.map((e) => `${e.studentId}:${e.subjectId}`));
  const current = currentTallies(tallies, enrolled);

  const attendance: SubjectAttendanceRow[] = subjects
    .map((subject) => {
      const own = current.filter((t) => t.subjectId === subject.id);
      const sum = own.reduce((acc, t) => ({ attended: acc.attended + t.attended, total: acc.total + t.total }), { attended: 0, total: 0 });
      const zones = own.map((t) => attendanceZone(t));
      return {
        subjectId: subject.id,
        code: subject.code,
        name: subject.name,
        type: subject.type,
        students: enrollments.filter((e) => e.subjectId === subject.id).length,
        counted: own.filter((t) => t.total > 0).length,
        percent: percentOf(sum.attended, sum.total),
        amber: zones.filter((z) => z === 'amber').length,
        red: zones.filter((z) => z === 'red').length,
      };
    })
    .filter((row) => row.students > 0);

  const lowest = [...lowestZones(current).values()];
  const pendingSubjects = new Set(marks.filter((m) => m.state === 'Submitted').map((m) => m.subjectId));

  return {
    today,
    counts,
    classesToday,
    studentsAtRisk: { amber: lowest.filter((z) => z === 'amber').length, red: lowest.filter((z) => z === 'red').length },
    pendingMarks: pendingSubjects.size,
    attendance,
    recentChanges: changes.map(toChange),
  };
}

/** Subjects with marks sent for release, oldest submission first (the queue order). */
export async function pendingMarks(store: AdminStore): Promise<PendingMarks[]> {
  const [subjects, marks, enrollments, slots] = await Promise.all([store.subjects(), store.marks(), store.currentEnrollments(), store.slots()]);
  const result: PendingMarks[] = [];
  for (const subject of subjects) {
    const own = marks.filter((m) => m.subjectId === subject.id);
    const submitted = own.filter((m) => m.state === 'Submitted');
    if (submitted.length === 0) continue;
    const grades: Partial<Record<Grade, number>> = {};
    for (const m of submitted) if (m.grade) grades[m.grade as Grade] = (grades[m.grade as Grade] ?? 0) + 1;
    const totals = submitted.map((m) => m.total).filter((t): t is number => t !== null);
    const firstSubmitted = submitted.reduce<Date>((min, m) => (m.submittedAt && m.submittedAt < min ? m.submittedAt : min), new Date(8.64e15));
    result.push({
      subjectId: subject.id,
      code: subject.code,
      name: subject.name,
      type: subject.type,
      teachers: [...new Set(slots.filter((s) => s.subjectId === subject.id).map((s) => s.teacher))].sort(),
      submitted: submitted.length,
      enrolled: enrollments.filter((e) => e.subjectId === subject.id).length,
      draft: own.filter((m) => m.state === 'Draft').length,
      submittedAt: firstSubmitted.toISOString(),
      grades,
      average: totals.length === 0 ? null : round2(totals.reduce((a, b) => a + b, 0) / totals.length),
    });
  }
  return result.sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
}

export async function adminStudents(store: AdminStore): Promise<AdminStudentsResponse> {
  const [students, enrollments, tallies] = await Promise.all([store.students(), store.currentEnrollments(), store.attendanceTallies()]);
  const enrolled = new Set(enrollments.map((e) => `${e.studentId}:${e.subjectId}`));
  const current = currentTallies(tallies, enrolled);
  const lowest = lowestZones(current);
  return {
    students: students
      .map((s) => {
        const own = current.filter((t) => t.studentId === s.id);
        const attended = own.reduce((a, t) => a + t.attended, 0);
        const total = own.reduce((a, t) => a + t.total, 0);
        return {
          studentId: s.id,
          regNo: s.regNo,
          name: s.name,
          branch: s.branch,
          semester: s.semester,
          emailHint: maskEmail(s.email),
          overall: percentOf(attended, total),
          lowestZone: lowest.get(s.id) ?? null,
        };
      })
      .sort((a, b) => a.regNo.localeCompare(b.regNo)),
  };
}

export async function adminTeachers(store: AdminStore): Promise<AdminTeachersResponse> {
  const [teachers, slots, subjects] = await Promise.all([store.teachers(), store.slots(), store.subjects()]);
  const codeOf = new Map(subjects.map((s) => [s.id, s.code]));
  return {
    teachers: teachers
      .map((t) => {
        const own = slots.filter((s) => s.teacherId === t.id);
        return {
          teacherId: t.id,
          name: t.name,
          department: t.department,
          emailHint: maskEmail(t.email),
          subjects: [...new Set(own.map((s) => codeOf.get(s.subjectId) ?? '?'))].sort(),
          weeklyClasses: own.length,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function adminSubjects(store: AdminStore): Promise<AdminSubjectsResponse> {
  const [subjects, enrollments, slots, syllabus] = await Promise.all([store.subjects(), store.currentEnrollments(), store.slots(), store.syllabusCounts()]);
  return {
    subjects: subjects
      .map((s) => {
        const own = enrollments.filter((e) => e.subjectId === s.id);
        return {
          subjectId: s.id,
          code: s.code,
          name: s.name,
          type: s.type,
          credits: s.credits,
          sections: [...new Set(own.map((e) => e.section))].sort(),
          teachers: [...new Set(slots.filter((x) => x.subjectId === s.id).map((x) => x.teacher))].sort(),
          students: new Set(own.map((e) => e.studentId)).size,
          syllabusItems: syllabus.get(s.id) ?? 0,
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code)),
  };
}
