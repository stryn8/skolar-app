/**
 * Marks parts per subject type (VSSUT regulations, Clause 10.3) and the grade they give.
 * Theory 100 = mid 30 + end 50 + TA 20; pass needs 15/50 end-sem and 35/100 overall.
 * Sessional (lab) 100 = day-to-day 80 + final test 20; pass needs 50/100.
 * Seminar 100 = report 20 + presentation 50 + viva 30.
 * Project 100 = day-to-day 50 + report 10 + presentation 20 + viva 20.
 * Seminar and project have no separate pass line in the spec, so the grade bands decide (F below 35).
 */
import { type Grade, gradeForMarks } from './grades';
import type { SubjectType } from './schemas/attendance-summary';

export const MARK_PARTS = {
  theory: { mid: 30, end: 50, ta: 20 },
  lab: { dayToDay: 80, finalTest: 20 },
  seminar: { report: 20, presentation: 50, viva: 30 },
  project: { dayToDay: 50, report: 10, presentation: 20, viva: 20 },
} as const satisfies Record<SubjectType, Record<string, number>>;

/** Words for each part, as shown in the app. */
export const MARK_PART_LABELS: Readonly<Record<string, string>> = {
  mid: 'Mid-sem',
  end: 'End-sem',
  ta: 'Teacher assessment',
  dayToDay: 'Day-to-day',
  finalTest: 'Final test',
  report: 'Report',
  presentation: 'Presentation',
  viva: 'Viva',
};

/** Raw marks: one number per part, or absent (grade Ab). */
export type MarkComponents = Record<string, number> | { absent: true };

export const isAbsent = (c: MarkComponents): c is { absent: true } => 'absent' in c && c.absent === true;

/** Throws when a part is missing, unknown or out of range. */
export function checkComponents(type: SubjectType, c: MarkComponents): void {
  if (isAbsent(c)) return;
  const parts: Record<string, number> = MARK_PARTS[type];
  for (const key of Object.keys(c)) {
    if (!(key in parts)) throw new RangeError(`${key} is not a part of ${type} marks`);
  }
  for (const [key, max] of Object.entries(parts)) {
    const v = c[key];
    if (v === undefined || !Number.isFinite(v) || v < 0 || v > max) {
      throw new RangeError(`${key} must be between 0 and ${max}, got ${String(v)}`);
    }
  }
}

/** Total out of 100, or null when absent. */
export function marksTotal(type: SubjectType, c: MarkComponents): number | null {
  checkComponents(type, c);
  if (isAbsent(c)) return null;
  return Object.keys(MARK_PARTS[type]).reduce((sum, key) => sum + (c[key] ?? 0), 0);
}

/** Grade for a subject's raw marks, with that type's pass rules. */
export function gradeForComponents(type: SubjectType, c: MarkComponents): Grade {
  const total = marksTotal(type, c);
  if (total === null) return 'Ab';
  if (type === 'theory' && ((c as Record<string, number>).end ?? 0) < 15) return 'F';
  if (type === 'lab' && total < 50) return 'F';
  return gradeForMarks(total);
}
