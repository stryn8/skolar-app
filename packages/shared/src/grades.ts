/**
 * Grades, VSSUT B.Tech regulations 2024-25, Clauses 10.3 and 12.
 * There is no "P" grade.
 */

export const GRADES = ['O', 'A+', 'A', 'B+', 'B', 'C', 'F', 'Ab'] as const;
export type Grade = (typeof GRADES)[number];

export const GRADE_POINTS: Readonly<Record<Grade, number>> = {
  O: 10,
  'A+': 9,
  A: 8,
  'B+': 7,
  B: 6,
  C: 5,
  F: 0,
  Ab: 0,
};

/** Lower edge of each band, highest first. Below 35 is F. */
const BANDS: ReadonlyArray<readonly [number, Grade]> = [
  [90, 'O'],
  [80, 'A+'],
  [70, 'A'],
  [60, 'B+'],
  [50, 'B'],
  [35, 'C'],
];

/** Grade for a total out of 100. Pass 'absent' for Ab. */
export function gradeForMarks(total: number | 'absent'): Grade {
  if (total === 'absent') return 'Ab';
  if (!Number.isFinite(total) || total < 0 || total > 100) {
    throw new RangeError(`total must be between 0 and 100, got ${total}`);
  }
  for (const [min, grade] of BANDS) {
    if (total >= min) return grade;
  }
  return 'F';
}

export function gradePoints(grade: Grade): number {
  return GRADE_POINTS[grade];
}

export interface TheoryMarks {
  /** out of 30 */
  mid: number;
  /** out of 50 */
  end: number;
  /** teacher's assessment, out of 20 (5 attendance/involvement + 15 quiz/test/assignment) */
  ta: number;
}

const THEORY_MAX: Readonly<TheoryMarks> = { mid: 30, end: 50, ta: 20 };

export function theoryTotal(marks: TheoryMarks): number {
  for (const key of ['mid', 'end', 'ta'] as const) {
    const v = marks[key];
    if (!Number.isFinite(v) || v < 0 || v > THEORY_MAX[key]) {
      throw new RangeError(`${key} must be between 0 and ${THEORY_MAX[key]}, got ${v}`);
    }
  }
  return marks.mid + marks.end + marks.ta;
}

/** Theory pass: at least 15/50 in end-sem and at least 35/100 overall. */
export function theoryPassed(marks: TheoryMarks): boolean {
  const total = theoryTotal(marks);
  return marks.end >= 15 && total >= 35;
}
