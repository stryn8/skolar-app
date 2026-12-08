import { describe, expect, it } from 'vitest';
import { maskEmail, meResponseSchema } from '../src';

describe('maskEmail', () => {
  it('keeps two letters and the domain, always five stars', () => {
    expect(maskEmail('ranbeer@gmail.com')).toBe('ra*****@gmail.com');
    expect(maskEmail('abcdefghijklmnop@example.com')).toBe('ab*****@example.com');
  });
  it('keeps one letter of short names', () => {
    expect(maskEmail('abc@example.com')).toBe('a*****@example.com');
    expect(maskEmail('a@example.com')).toBe('a*****@example.com');
  });
  it('never returns the full address', () => {
    for (const e of ['ab@x.in', 'abcd@x.in', 'student02@example.com']) {
      expect(maskEmail(e)).not.toBe(e);
      expect(maskEmail(e)).toContain('*****');
    }
  });
  it('handles junk without throwing', () => {
    expect(maskEmail('not-an-email')).toBe('*****');
    expect(maskEmail('@example.com')).toBe('*****');
  });
});

describe('meResponseSchema', () => {
  it('accepts a student and a teacher', () => {
    expect(
      meResponseSchema.parse({
        role: 'student', name: 'Demo Student', emailHint: 'ra*****@gmail.com',
        student: { regNo: '9900000001', branch: 'IT', semester: 7 },
      }).role,
    ).toBe('student');
    expect(
      meResponseSchema.parse({ role: 'teacher', name: 'Demo Teacher', emailHint: 'st*****@gmail.com', teacher: { department: 'IT' } }).role,
    ).toBe('teacher');
  });
  it('rejects an unknown role', () => {
    expect(() => meResponseSchema.parse({ role: 'hod', name: 'x', emailHint: 'x' })).toThrow();
  });

  it('accepts an admin (web dashboard)', () => {
    expect(meResponseSchema.parse({ role: 'admin', name: 'x', emailHint: 'x' })).toEqual({ role: 'admin', name: 'x', emailHint: 'x' });
  });
});
