import { describe, expect, it } from 'vitest';
import {
  attendancePercent,
  attendanceZone,
  eligibility,
  skipAdvice,
  tallySessions,
  type AttendanceCount,
} from '../src';

const c = (attended: number, total: number): AttendanceCount => ({ attended, total });

describe('worked examples (docs/api-and-tests.md section 4)', () => {
  it('T=40, A=32: 80%, green, can skip 2', () => {
    expect(attendancePercent(c(32, 40))).toBe(80);
    expect(attendanceZone(c(32, 40))).toBe('green');
    expect(skipAdvice(c(32, 40))).toEqual({ kind: 'canSkip', classes: 2 });
  });

  it('T=40, A=32: skipping 2 keeps 75% or more, skipping 3 drops below', () => {
    expect(attendanceZone(c(32, 42))).toBe('green'); // 76.2%
    expect(attendanceZone(c(32, 43))).toBe('amber'); // 74.4%
  });

  it('T=36, A=24: 66.67%, amber, must attend 12', () => {
    expect(attendancePercent(c(24, 36))).toBeCloseTo(66.67, 2);
    expect(attendanceZone(c(24, 36))).toBe('amber');
    expect(skipAdvice(c(24, 36))).toEqual({ kind: 'mustAttend', classes: 12 });
  });

  it('T=36, A=24: attending 12 in a row reaches exactly 75%', () => {
    expect(attendancePercent(c(36, 48))).toBe(75);
    expect(attendanceZone(c(36, 48))).toBe('green');
    expect(attendanceZone(c(35, 47))).toBe('amber'); // one short
  });

  it('T=36, A=20: 55.56%, red', () => {
    expect(attendancePercent(c(20, 36))).toBeCloseTo(55.56, 2);
    expect(attendanceZone(c(20, 36))).toBe('red');
  });

  it('T=0: no percentage, no zone, no skip', () => {
    expect(attendancePercent(c(0, 0))).toBeNull();
    expect(attendanceZone(c(0, 0))).toBeNull();
    expect(skipAdvice(c(0, 0))).toEqual({ kind: 'noClasses' });
  });
});

describe('zone edges (T9, T12)', () => {
  it('exactly 75.00% is green', () => {
    expect(attendanceZone(c(3, 4))).toBe('green');
    expect(attendanceZone(c(75, 100))).toBe('green');
    expect(skipAdvice(c(75, 100))).toEqual({ kind: 'canSkip', classes: 0 });
  });

  it('just under 75% is amber', () => {
    expect(attendanceZone(c(74, 100))).toBe('amber');
    expect(attendanceZone(c(149, 199))).toBe('amber'); // 74.87%
  });

  it('exactly 65.00% is amber', () => {
    expect(attendanceZone(c(13, 20))).toBe('amber');
    expect(attendanceZone(c(65, 100))).toBe('amber');
  });

  it('just under 65% is red', () => {
    expect(attendanceZone(c(64, 100))).toBe('red');
    expect(attendanceZone(c(129, 199))).toBe('red'); // 64.82%
  });

  it('100% and 0%', () => {
    expect(attendanceZone(c(10, 10))).toBe('green');
    expect(skipAdvice(c(10, 10))).toEqual({ kind: 'canSkip', classes: 3 }); // 10/13 = 76.9%, 10/14 = 71.4%
    expect(attendanceZone(c(0, 5))).toBe('red');
    expect(skipAdvice(c(0, 5))).toEqual({ kind: 'mustAttend', classes: 15 }); // 15/20 = 75%
  });
});

describe('skip calculator agrees with brute force', () => {
  it('for every A <= T <= 120', () => {
    for (let t = 1; t <= 120; t++) {
      for (let a = 0; a <= t; a++) {
        const advice = skipAdvice(c(a, t));
        if (advice.kind === 'canSkip') {
          const x = advice.classes;
          expect(4 * a >= 3 * (t + x)).toBe(true);
          expect(4 * a >= 3 * (t + x + 1)).toBe(false);
        } else if (advice.kind === 'mustAttend') {
          const y = advice.classes;
          expect(4 * (a + y) >= 3 * (t + y)).toBe(true);
          expect(4 * (a + y - 1) >= 3 * (t + y - 1)).toBe(false);
        } else {
          throw new Error('unexpected noClasses');
        }
      }
    }
  });
});

describe('input checks', () => {
  it('rejects attended more than total, negatives and fractions', () => {
    expect(() => attendanceZone(c(5, 4))).toThrow(RangeError);
    expect(() => attendanceZone(c(-1, 4))).toThrow(RangeError);
    expect(() => skipAdvice(c(1.5, 4))).toThrow(RangeError);
  });
});

describe('tallySessions (rule 2: cancelled left out)', () => {
  it('counts Held and Extra only, Present as attended', () => {
    const result = tallySessions([
      { status: 'Held', mark: 'Present' },
      { status: 'Held', mark: 'Absent' },
      { status: 'Extra', mark: 'Present' },
      { status: 'Cancelled', mark: null },
      { status: 'Rescheduled', mark: null },
      { status: 'Scheduled', mark: null },
      { status: 'Held', mark: null }, // taken but not marked yet
    ]);
    expect(result).toEqual({ attended: 2, total: 3 });
  });
});

describe('eligibility (Clause 7)', () => {
  it('green eligible, amber condonation, red not eligible, no classes none', () => {
    expect(eligibility(attendanceZone({ attended: 3, total: 4 }))).toBe('eligible'); // exactly 75.00
    expect(eligibility(attendanceZone({ attended: 13, total: 20 }))).toBe('condonation'); // exactly 65.00
    expect(eligibility(attendanceZone({ attended: 20, total: 36 }))).toBe('notEligible'); // T12: 55.56
    expect(eligibility(attendanceZone({ attended: 0, total: 0 }))).toBeNull();
  });
});
