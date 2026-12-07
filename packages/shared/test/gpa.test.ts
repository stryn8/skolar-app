import { describe, expect, it } from 'vitest';
import { cgpa, cgpaToPercentage, creditPoints, round2, semesterTotals, sgpa, type SubjectResult } from '../src';

// Illustrative semester from docs/api-and-tests.md section 4
const semester: SubjectResult[] = [
  { credits: 3, grade: 'A+' }, // Theory1: 27.0
  { credits: 3, grade: 'A' }, // Theory2: 24.0
  { credits: 4, grade: 'O' }, // Theory3: 40.0
  { credits: 1.5, grade: 'B+' }, // Sessional: 10.5
  { credits: 3, grade: 'A' }, // Project-I: 24.0
];

describe('worked example: SGPA and CGPA', () => {
  it('credit points per subject', () => {
    expect(semester.map(creditPoints)).toEqual([27, 24, 40, 10.5, 24]);
  });

  it('credit index 125.5 over 14.5 credits gives SGPA 8.66', () => {
    expect(semesterTotals(semester)).toEqual({ creditPoints: 125.5, credits: 14.5 });
    expect(sgpa(semester)).toBe(8.66);
  });

  it('with earlier semesters 900 over 112: CGPA 8.11, percentage 76.1', () => {
    const value = cgpa([{ creditPoints: 900, credits: 112 }, semesterTotals(semester)]);
    expect(value).toBe(8.11);
    expect(cgpaToPercentage(value!)).toBe(76.1);
  });
});

describe('edges', () => {
  it('no subjects: null', () => {
    expect(sgpa([])).toBeNull();
    expect(cgpa([])).toBeNull();
  });

  it('F and Ab count their credits with 0 points', () => {
    expect(sgpa([{ credits: 3, grade: 'O' }, { credits: 3, grade: 'F' }])).toBe(5);
    expect(sgpa([{ credits: 4, grade: 'A' }, { credits: 4, grade: 'Ab' }])).toBe(4);
  });

  it('rejects zero or negative credits', () => {
    expect(() => creditPoints({ credits: 0, grade: 'O' })).toThrow(RangeError);
    expect(() => creditPoints({ credits: -3, grade: 'O' })).toThrow(RangeError);
  });

  it('round2 rounds half up without float slip', () => {
    expect(round2(8.655)).toBe(8.66);
    expect(round2(1.005)).toBe(1.01);
    expect(round2(76.10000000000001)).toBe(76.1);
    expect(round2(8.654)).toBe(8.65);
  });
});
