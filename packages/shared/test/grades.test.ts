import { describe, expect, it } from 'vitest';
import { gradeForMarks, gradePoints, theoryPassed, theoryTotal } from '../src';

describe('worked example: mid 24/30, end 38/50, TA 16/20', () => {
  const marks = { mid: 24, end: 38, ta: 16 };
  it('totals 78 and grades A (8 points)', () => {
    expect(theoryTotal(marks)).toBe(78);
    expect(gradeForMarks(78)).toBe('A');
    expect(gradePoints('A')).toBe(8);
  });
  it('passes (end 38 >= 15, total 78 >= 35)', () => {
    expect(theoryPassed(marks)).toBe(true);
  });
});

describe('grade band edges', () => {
  it.each([
    [100, 'O', 10],
    [90, 'O', 10],
    [89.99, 'A+', 9],
    [80, 'A+', 9],
    [79.5, 'A', 8],
    [70, 'A', 8],
    [69, 'B+', 7],
    [60, 'B+', 7],
    [59.9, 'B', 6],
    [50, 'B', 6],
    [49, 'C', 5],
    [35, 'C', 5],
    [34.99, 'F', 0],
    [0, 'F', 0],
  ] as const)('%s -> %s (%s points)', (total, grade, points) => {
    expect(gradeForMarks(total)).toBe(grade);
    expect(gradePoints(gradeForMarks(total))).toBe(points);
  });

  it('absent is Ab with 0 points', () => {
    expect(gradeForMarks('absent')).toBe('Ab');
    expect(gradePoints('Ab')).toBe(0);
  });

  it('rejects totals outside 0 to 100', () => {
    expect(() => gradeForMarks(-1)).toThrow(RangeError);
    expect(() => gradeForMarks(100.5)).toThrow(RangeError);
    expect(() => gradeForMarks(Number.NaN)).toThrow(RangeError);
  });
});

describe('theory pass rule', () => {
  it('fails with 14/50 end-sem even if total is above 35', () => {
    expect(theoryPassed({ mid: 30, end: 14, ta: 20 })).toBe(false); // total 64
  });
  it('passes at exactly 15/50 end-sem and 35 total', () => {
    expect(theoryPassed({ mid: 10, end: 15, ta: 10 })).toBe(true);
  });
  it('fails at 34 total even with 15 end-sem', () => {
    expect(theoryPassed({ mid: 10, end: 15, ta: 9 })).toBe(false);
  });
  it('rejects marks above the part maximum', () => {
    expect(() => theoryTotal({ mid: 31, end: 0, ta: 0 })).toThrow(RangeError);
    expect(() => theoryTotal({ mid: 0, end: 51, ta: 0 })).toThrow(RangeError);
    expect(() => theoryTotal({ mid: 0, end: 0, ta: 21 })).toThrow(RangeError);
  });
});
