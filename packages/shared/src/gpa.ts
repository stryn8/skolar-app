import { type Grade, gradePoints } from './grades';
import { round2 } from './math';

/**
 * Credit point = credit x grade point.
 * SGPA = semester credit points / semester credits.
 * CGPA = all credit points so far / all credits so far.
 * Both rounded to 2 decimals. Percentage = (CGPA - 0.5) x 10.
 * F and Ab subjects count their credits with 0 points.
 */

export interface SubjectResult {
  credits: number;
  grade: Grade;
}

export interface CreditTotals {
  /** sum of credit points (credit index) */
  creditPoints: number;
  credits: number;
}

function checkCredits(credits: number): void {
  if (!Number.isFinite(credits) || credits <= 0) {
    throw new RangeError(`credits must be more than 0, got ${credits}`);
  }
}

export function creditPoints({ credits, grade }: SubjectResult): number {
  checkCredits(credits);
  return credits * gradePoints(grade);
}

export function semesterTotals(results: ReadonlyArray<SubjectResult>): CreditTotals {
  let points = 0;
  let credits = 0;
  for (const r of results) {
    points += creditPoints(r);
    credits += r.credits;
  }
  return { creditPoints: points, credits };
}

/** SGPA for one semester. null when there are no subjects. */
export function sgpa(results: ReadonlyArray<SubjectResult>): number | null {
  const t = semesterTotals(results);
  return t.credits === 0 ? null : round2(t.creditPoints / t.credits);
}

/** CGPA over every semester so far. null when there are no credits. */
export function cgpa(semesters: ReadonlyArray<CreditTotals>): number | null {
  let points = 0;
  let credits = 0;
  for (const s of semesters) {
    points += s.creditPoints;
    credits += s.credits;
  }
  return credits === 0 ? null : round2(points / credits);
}

/** Percentage equivalent of a CGPA: (CGPA - 0.5) x 10, to 2 decimals. */
export function cgpaToPercentage(value: number): number {
  return round2((value - 0.5) * 10);
}
