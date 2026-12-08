import { describe, expect, it } from 'vitest';
import { codeRequestSchema, codeVerifySchema } from '../src';

describe('backup sign-in schemas', () => {
  it('accepts a reg no or an email, trimmed and lower-cased', () => {
    expect(codeRequestSchema.parse({ regNo: ' 9900000001 ' })).toEqual({ regNo: '9900000001' });
    expect(codeRequestSchema.parse({ email: ' Teacher2@Example.com ' })).toEqual({ email: 'teacher2@example.com' });
  });
  it('rejects both, neither, extra fields and junk', () => {
    for (const bad of [{}, { regNo: '9900000001', email: 'a@b.co' }, { regNo: '99-00' }, { email: 'nope' }, { regNo: '9900000001', role: 'admin' }]) {
      expect(codeRequestSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });
  it('code must be exactly 6 digits', () => {
    expect(codeVerifySchema.parse({ regNo: '9900000001', code: ' 123456 ' }).code).toBe('123456');
    for (const code of ['12345', '1234567', '12a456', '']) {
      expect(codeVerifySchema.safeParse({ regNo: '9900000001', code }).success, code).toBe(false);
    }
  });
});
