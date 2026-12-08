import { describe, expect, it } from 'vitest';
import { gradeForComponents, marksTotal, markComponentsSchema, deviceBodySchema } from '../src';

describe('marks totals and grades', () => {
  it('worked example: 24 + 38 + 16 = 78 -> A', () => {
    const c = { mid: 24, end: 38, ta: 16 };
    expect(marksTotal('theory', c)).toBe(78);
    expect(gradeForComponents('theory', c)).toBe('A');
  });

  it('theory below 15 in end-sem fails even with a high total', () => {
    expect(gradeForComponents('theory', { mid: 30, end: 14, ta: 20 })).toBe('F');
    expect(gradeForComponents('theory', { mid: 10, end: 15, ta: 10 })).toBe('C');
    expect(gradeForComponents('theory', { mid: 5, end: 15, ta: 10 })).toBe('F');
  });

  it('sessional needs 50 to pass', () => {
    expect(gradeForComponents('lab', { dayToDay: 40, finalTest: 9 })).toBe('F');
    expect(gradeForComponents('lab', { dayToDay: 40, finalTest: 10 })).toBe('B');
    expect(gradeForComponents('lab', { dayToDay: 70, finalTest: 16 })).toBe('A+');
  });

  it('seminar and project add their parts', () => {
    expect(marksTotal('seminar', { report: 18, presentation: 40, viva: 25 })).toBe(83);
    expect(marksTotal('project', { dayToDay: 45, report: 9, presentation: 18, viva: 18 })).toBe(90);
    expect(gradeForComponents('project', { dayToDay: 45, report: 9, presentation: 18, viva: 18 })).toBe('O');
  });

  it('absent gives Ab and no total', () => {
    expect(marksTotal('theory', { absent: true })).toBeNull();
    expect(gradeForComponents('lab', { absent: true })).toBe('Ab');
  });

  it('rejects missing, unknown and out-of-range parts', () => {
    expect(() => marksTotal('theory', { mid: 20, end: 30 })).toThrow(RangeError);
    expect(() => marksTotal('theory', { mid: 20, end: 30, ta: 10, bonus: 5 })).toThrow(RangeError);
    expect(() => marksTotal('theory', { mid: 31, end: 30, ta: 10 })).toThrow(RangeError);
    expect(() => marksTotal('lab', { dayToDay: -1, finalTest: 10 })).toThrow(RangeError);
  });

  it('schemas accept marks and Expo tokens', () => {
    expect(markComponentsSchema.safeParse({ absent: true }).success).toBe(true);
    expect(markComponentsSchema.safeParse({ mid: 20 }).success).toBe(true);
    expect(markComponentsSchema.safeParse({ absent: false }).success).toBe(false);
    expect(deviceBodySchema.safeParse({ expoPushToken: 'ExponentPushToken[abc123]' }).success).toBe(true);
    expect(deviceBodySchema.safeParse({ expoPushToken: 'abc' }).success).toBe(false);
  });
});
