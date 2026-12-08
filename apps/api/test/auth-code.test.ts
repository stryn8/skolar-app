import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { codeRequestResponseSchema, sessionResponseSchema } from '@skolar/shared';
import { createApp } from '../src/app.js';
import { madeUpHint } from '../src/auth/sign-in-codes.js';
import { HttpError } from '../src/lib/http-error.js';
import { RateLimiter } from '../src/lib/rate-limit.js';
import { FakeCodeService, GOOD_CODE, MemoryIdentityStore, fakeCodeDeps } from './helpers/auth.js';
import { MemoryAttendanceStore } from './helpers/attendance.js';
import { MemoryTeachingStore } from './helpers/teaching.js';
import { MemoryAcademicStore } from './helpers/academics.js';
import { MemoryAdminStore } from './helpers/admin.js';

let codes: FakeCodeService;
let app: ReturnType<typeof createApp>;
let clock: number;

function build(overrides: Partial<ReturnType<typeof fakeCodeDeps>> = {}) {
  codes = new FakeCodeService();
  clock = 1_000_000;
  app = createApp({
    verifyToken: async () => {
      throw new HttpError(401, 'unauthorized', 'Sign in to continue.');
    },
    identities: new MemoryIdentityStore([]),
    ...fakeCodeDeps(codes), attendance: new MemoryAttendanceStore(), teaching: new MemoryTeachingStore(), academics: new MemoryAcademicStore(), admin: new MemoryAdminStore(),
    now: () => clock,
    ...overrides,
  });
}
beforeEach(() => build());

const ask = (body: object) => request(app).post('/auth/code/request').send(body);
const verify = (body: object) => request(app).post('/auth/code/verify').send(body);

describe('POST /auth/code/request', () => {
  it('reg no on file: sends a code to the email on file, reply shows only a masked hint', async () => {
    const res = await ask({ regNo: '9900000001' });
    expect(res.status).toBe(200);
    expect(codeRequestResponseSchema.parse(res.body).emailHint).toBe('st*****@example.com');
    expect(JSON.stringify(res.body)).not.toContain('student@example.com');
    expect(codes.sent).toEqual(['student@example.com']);
  });

  it('T8: reg no not on file: no code sent, same reply shape and message', async () => {
    const known = await ask({ regNo: '9900000001' });
    const unknown = await ask({ regNo: '9900000099' });
    expect(unknown.status).toBe(200);
    expect(Object.keys(unknown.body).sort()).toEqual(Object.keys(known.body).sort());
    expect(unknown.body.message).toBe(known.body.message);
    expect(unknown.body.emailHint).toMatch(/^[a-z]{2}\*{5}@gmail\.com$/);
    expect(codes.sent).toEqual(['student@example.com']);
  });

  it('made-up hint is stable, so asking twice does not give it away', async () => {
    const a = await ask({ regNo: '9900000099' });
    clock += 16 * 60_000; // new rate-limit window
    const b = await ask({ regNo: '9900000099' });
    expect(a.body.emailHint).toBe(b.body.emailHint);
    expect(madeUpHint('test-hint-secret', 'reg:9900000099')).toBe(a.body.emailHint);
    expect(madeUpHint('another-secret', 'reg:9900000099')).toMatch(/^[a-z]{2}\*{5}@gmail\.com$/);
  });

  it('teacher email on file gets a code; a student email in the teacher box does not', async () => {
    await ask({ email: 'Teacher@Example.com' });
    await ask({ email: 'student@example.com' });
    expect(codes.sent).toEqual(['teacher@example.com']);
  });

  it('email path: hint is the typed email masked, whether or not it is on file', async () => {
    const known = await ask({ email: 'Teacher@Example.com' });
    const unknown = await ask({ email: 'nobody@example.com' });
    expect(known.body.emailHint).toBe('te*****@example.com');
    expect(unknown.body.emailHint).toBe('no*****@example.com');
    expect(unknown.body.message).toBe(known.body.message);
    expect(codes.sent).toEqual(['teacher@example.com']);
  });

  it('a failing email send still gives the neutral reply', async () => {
    codes.sendCode = async () => {
      throw new Error('SMTP down');
    };
    const err = console.error;
    console.error = () => {};
    const res = await ask({ regNo: '9900000001' });
    await new Promise((r) => setTimeout(r, 10));
    console.error = err;
    expect(res.status).toBe(200);
  });

  it('bad input is 400', async () => {
    for (const body of [{}, { regNo: '' }, { regNo: '9900000001', email: 'a@b.co' }, { email: 'not-email' }]) {
      expect((await ask(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect(codes.sent).toHaveLength(0);
  });
});

describe('POST /auth/code/verify', () => {
  it('right code: returns the session for supabase.auth.setSession', async () => {
    await ask({ regNo: '9900000001' });
    const res = await verify({ regNo: '9900000001', code: GOOD_CODE });
    expect(res.status).toBe(200);
    expect(sessionResponseSchema.parse(res.body).access_token).toBe('access-for-student@example.com');
  });

  it('T7: wrong code is rejected with no session', async () => {
    await ask({ regNo: '9900000001' });
    const res = await verify({ regNo: '9900000001', code: '000000' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { code: 'invalid_code', message: 'That code is wrong or has expired.' } });
  });

  it('T7: expired code is rejected the same way', async () => {
    await ask({ regNo: '9900000001' });
    codes.expired.add('student@example.com');
    const res = await verify({ regNo: '9900000001', code: GOOD_CODE });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_code');
  });

  it('reg no not on file looks exactly like a wrong code and never reaches Supabase', async () => {
    const res = await verify({ regNo: '9900000099', code: GOOD_CODE });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_code');
    expect(codes.verified).toHaveLength(0);
  });

  it('failures are slowed to the minimum time', async () => {
    build({ minFailureMs: 60 });
    const started = Date.now();
    await verify({ regNo: '9900000099', code: GOOD_CODE });
    expect(Date.now() - started).toBeGreaterThanOrEqual(55);
  });

  it('code must be 6 digits', async () => {
    expect((await verify({ regNo: '9900000001', code: '12345' })).status).toBe(400);
    expect((await verify({ regNo: '9900000001', code: 'abcdef' })).body.error.code).toBe('invalid_input');
  });
});

describe('rate limits (counted for every input, known or not)', () => {
  it('3 code requests per reg no per 15 minutes, then 429, then open again', async () => {
    for (let i = 0; i < 3; i++) expect((await ask({ regNo: '9900000099' })).status).toBe(200);
    const blocked = await ask({ regNo: '9900000099' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('too_many_requests');
    clock += 15 * 60_000;
    expect((await ask({ regNo: '9900000099' })).status).toBe(200);
  });

  it('known and unknown reg nos hit the limit at the same point', async () => {
    const statuses = async (regNo: string) => {
      const out: number[] = [];
      for (let i = 0; i < 4; i++) out.push((await ask({ regNo })).status);
      return out;
    };
    const known = await statuses('9900000001');
    build();
    expect(await statuses('9900000099')).toEqual(known);
  });

  it('5 code checks per reg no, so the 6-digit code cannot be guessed', async () => {
    await ask({ regNo: '9900000001' });
    for (let i = 0; i < 5; i++) expect((await verify({ regNo: '9900000001', code: `00000${i}` })).status).toBe(400);
    expect((await verify({ regNo: '9900000001', code: GOOD_CODE })).status).toBe(429);
  });

  it('10 code requests per address across different reg nos', async () => {
    for (let i = 10; i < 20; i++) expect((await ask({ regNo: `99000000${i}` })).status).toBe(200);
    expect((await ask({ regNo: '9900000020' })).status).toBe(429);
  });
});

describe('RateLimiter', () => {
  it('allows the limit, blocks the next, resets after the window', () => {
    let t = 0;
    const rl = new RateLimiter(2, 1000, () => t);
    expect([rl.take('a'), rl.take('a'), rl.take('a'), rl.take('b')]).toEqual([true, true, false, true]);
    t = 1000;
    expect(rl.take('a')).toBe(true);
  });
});
