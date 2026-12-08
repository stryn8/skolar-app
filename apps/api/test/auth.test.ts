import { randomUUID } from 'node:crypto';
import express from 'express';
import { SignJWT } from 'jose';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { meResponseSchema } from '@skolar/shared';
import { createApp } from '../src/app.js';
import { authenticate, requireRole } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errors.js';
import { createTokenVerifier } from '../src/auth/token.js';
import {
  AUDIENCE,
  ISSUER,
  MemoryIdentityStore,
  demoStudent,
  demoTeacher,
  fakeCodeDeps,
  makeTestKeys,
  signToken,
  type TestKeys,
} from './helpers/auth.js';
import { MemoryAttendanceStore } from './helpers/attendance.js';
import { MemoryTeachingStore } from './helpers/teaching.js';
import { MemoryAcademicStore } from './helpers/academics.js';
import { MemoryAdminStore } from './helpers/admin.js';

let keys: TestKeys;
let store: MemoryIdentityStore;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  keys = await makeTestKeys();
});
beforeEach(() => {
  store = new MemoryIdentityStore([demoStudent(), demoTeacher()]);
  app = createApp({ verifyToken: keys.verifyToken, identities: store, ...fakeCodeDeps(), attendance: new MemoryAttendanceStore(), teaching: new MemoryTeachingStore(), academics: new MemoryAcademicStore(), admin: new MemoryAdminStore() });
});

const me = (token?: string) => {
  const req = request(app).get('/me');
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
};

describe('T15: no token or a bad token gives 401', () => {
  it('no Authorization header', async () => {
    const res = await me();
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('unauthorized');
  });

  it('header that is not a Bearer JWT', async () => {
    for (const header of ['Basic abc', 'Bearer', 'Bearer not-a-jwt', 'bearer a.b.c d']) {
      const res = await request(app).get('/me').set('Authorization', header);
      expect(res.status, header).toBe(401);
    }
  });

  it('expired token', async () => {
    const res = await me(await signToken(keys, { expiresIn: -10 }));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('token_expired');
  });

  it('token signed by a key the API does not trust', async () => {
    expect((await me(await signToken(keys, { key: keys.strangerKey }))).status).toBe(401);
  });

  it('wrong issuer or audience', async () => {
    expect((await me(await signToken(keys, { issuer: 'https://other.supabase.co/auth/v1' }))).status).toBe(401);
    expect((await me(await signToken(keys, { audience: 'other' }))).status).toBe(401);
  });

  it('anon-role token, or a token without an email', async () => {
    expect((await me(await signToken(keys, { role: 'anon' }))).status).toBe(401);
    expect((await me(await signToken(keys, { email: null }))).status).toBe(401);
  });

  it('HS256 token is never accepted (algorithm confusion)', async () => {
    const hs = await new SignJWT({ role: 'authenticated', email: 'student@example.com' })
      .setProtectedHeader({ alg: 'HS256', kid: 'test-key-1' })
      .setSubject(randomUUID())
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('x'.repeat(32)));
    expect((await me(hs)).status).toBe(401);
  });

  it('a 401 never touches the database', async () => {
    const spy = vi.spyOn(store, 'findByEmail');
    await me(await signToken(keys, { expiresIn: -10 }));
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('T13: verified token whose email is not in admin data gives 403', () => {
  it('unknown email', async () => {
    const res = await me(await signToken(keys, { email: 'stranger@gmail.com' }));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('not_registered');
    expect(JSON.stringify(res.body)).not.toContain('stranger@gmail.com');
    expect(store.links).toHaveLength(0);
  });

  it('email removed from admin data after linking loses access', async () => {
    const sub = randomUUID();
    expect((await me(await signToken(keys, { sub, email: 'student@example.com' }))).status).toBe(200);
    store.rows = store.rows.filter((r) => r.role !== 'student');
    expect((await me(await signToken(keys, { sub, email: 'student@example.com' }))).status).toBe(403);
  });

  it('same email on a student and a teacher row is refused', async () => {
    store.rows.push({ ...demoTeacher(), teacherId: randomUUID(), email: 'student@example.com' });
    const res = await me(await signToken(keys, { email: 'student@example.com' }));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('account_conflict');
  });
});

describe('GET /me and first sign-in linking', () => {
  it('student: role from admin data, masked email, linked on first call only', async () => {
    const sub = randomUUID();
    const token = await signToken(keys, { sub, email: 'student@example.com' });
    const first = await me(token);
    expect(first.status).toBe(200);
    expect(meResponseSchema.parse(first.body)).toEqual({
      role: 'student',
      name: 'Demo Student',
      emailHint: 'st*****@example.com',
      student: { regNo: '9900000001', branch: 'IT', semester: 7 },
    });
    expect(JSON.stringify(first.body)).not.toContain('student@example.com');
    expect(store.links).toEqual([{ id: '11111111-1111-4111-8111-111111111111', userId: sub }]);

    expect((await me(token)).status).toBe(200);
    expect(store.links).toHaveLength(1);
  });

  it('teacher gets the teacher role', async () => {
    const res = await me(await signToken(keys, { email: 'teacher@example.com' }));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ role: 'teacher', name: 'Demo Teacher', emailHint: 'te*****@example.com', teacher: { department: 'IT' } });
  });

  it('email in the token is matched without case or spaces', async () => {
    const res = await me(await signToken(keys, { email: 'Student@Example.COM' }));
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('student');
  });

  it('a claimed role in the token is ignored; admin data decides', async () => {
    const token = await new SignJWT({ role: 'authenticated', email: 'student@example.com', app_role: 'teacher', user_role: 'admin' })
      .setProtectedHeader({ alg: 'ES256', kid: 'test-key-1' })
      .setSubject(randomUUID())
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setExpirationTime('1h')
      .sign(keys.privateKey);
    expect((await me(token)).body.role).toBe('student');
  });

  it('re-links when the same email arrives with a new Supabase user id', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const oldSub = randomUUID();
    const newSub = randomUUID();
    await me(await signToken(keys, { sub: oldSub, email: 'student@example.com' }));
    const res = await me(await signToken(keys, { sub: newSub, email: 'student@example.com' }));
    expect(res.status).toBe(200);
    expect(store.rows.find((r) => r.role === 'student')?.authUserId).toBe(newSub);
    warn.mockRestore();
  });
});

describe('requireRole (role check after the token check)', () => {
  const probe = () => {
    const p = express();
    p.get('/teacher-only', authenticate({ verifyToken: keys.verifyToken, identities: store }), requireRole('teacher'), (_req, res) => {
      res.json({ ok: true });
    });
    p.use(errorHandler);
    return p;
  };

  it('student is refused with 403', async () => {
    const token = await signToken(keys, { email: 'student@example.com' });
    const res = await request(probe()).get('/teacher-only').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('forbidden');
  });

  it('teacher passes', async () => {
    const token = await signToken(keys, { email: 'teacher@example.com' });
    const res = await request(probe()).get('/teacher-only').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('no token is 401 before any role check', async () => {
    expect((await request(probe()).get('/teacher-only')).status).toBe(401);
  });
});

describe('signing keys unavailable', () => {
  it('gives 503, not 401, so the app does not sign the user out', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const verifyToken = createTokenVerifier({
      keys: async () => {
        throw new TypeError('fetch failed');
      },
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    const down = createApp({ verifyToken, identities: store, ...fakeCodeDeps(), attendance: new MemoryAttendanceStore(), teaching: new MemoryTeachingStore(), academics: new MemoryAcademicStore(), admin: new MemoryAdminStore() });
    const res = await request(down).get('/me').set('Authorization', `Bearer ${await signToken(keys)}`);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('auth_unavailable');
    err.mockRestore();
  });
});
