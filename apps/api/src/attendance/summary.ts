// Builds the student's attendance figures from per-session records (rule 1: never stored totals).
import {
  attendanceZone,
  eligibility,
  round2,
  sessionCounts,
  skipAdvice,
  attendancePercent,
  tallySessions,
  type AttendanceCount,
  type AttendanceFigure,
  type AttendanceSummary,
  type SubjectAttendance,
  type SubjectDetail,
  type SubjectSession,
} from '@skolar/shared';
import type { EnrolledSubject, StudentSession } from './store.js';

export function figure(count: AttendanceCount): AttendanceFigure {
  const percent = attendancePercent(count);
  return { ...count, percent: percent === null ? null : round2(percent), zone: attendanceZone(count) };
}

export function subjectAttendance(subject: EnrolledSubject, sessions: readonly StudentSession[]): SubjectAttendance {
  const count = tallySessions(sessions.filter((s) => s.subjectId === subject.subjectId));
  const fig = figure(count);
  return { ...subject, ...fig, skip: skipAdvice(count), eligibility: eligibility(fig.zone) };
}

export function buildSummary(
  semester: number,
  subjects: readonly EnrolledSubject[],
  sessions: readonly StudentSession[],
): AttendanceSummary {
  const rows = subjects.map((subject) => subjectAttendance(subject, sessions));
  const overall = rows.reduce<AttendanceCount>(
    (sum, row) => ({ attended: sum.attended + row.attended, total: sum.total + row.total }),
    { attended: 0, total: 0 },
  );
  return { semester, overall: figure(overall), subjects: rows };
}

/**
 * Session list behind one percentage, newest first.
 * Lab record status is shown from the second lab session on (the first has no record to hand in).
 */
export function buildSubjectDetail(subject: EnrolledSubject, sessions: readonly StudentSession[]): SubjectDetail {
  const own = sessions.filter((s) => s.subjectId === subject.subjectId);
  const oldestFirst = [...own].sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period);
  const firstLabHeld = subject.type === 'lab' ? oldestFirst.find((s) => sessionCounts(s.status)) : undefined;

  const list: SubjectSession[] = oldestFirst.reverse().map((s) => {
    const counted = sessionCounts(s.status) && s.mark !== null;
    return {
      sessionId: s.sessionId,
      date: s.date,
      period: s.period,
      periods: s.periods,
      room: s.room,
      status: s.status,
      mark: counted ? s.mark : null,
      counted,
      labRecord:
        subject.type === 'lab' && counted && s.sessionId !== firstLabHeld?.sessionId ? (s.labSubmitted ?? false) : null,
    };
  });
  return { subject: subjectAttendance(subject, sessions), sessions: list };
}
