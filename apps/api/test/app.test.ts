import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { HttpError } from '../src/lib/http-error.js';
import { errorHandler } from '../src/middleware/errors.js';
import express from 'express';
import { z } from 'zod';
import { MemoryIdentityStore, fakeCodeDeps } from './helpers/auth.js';
import { MemoryAttendanceStore } from './helpers/attendance.js';
import { MemoryTeachingStore } from './helpers/teaching.js';
import { MemoryAcademicStore } from './helpers/academics.js';
import { MemoryAdminStore } from './helpers/admin.js';

const app = createApp({
  verifyToken: async () => {
    throw new HttpError(401, 'unauthorized', 'Sign in to continue.');
  },
  identities: new MemoryIdentityStore([]),
  ...fakeCodeDeps(), attendance: new MemoryAttendanceStore(), teaching: new MemoryTeachingStore(), academics: new MemoryAcademicStore(), admin: new MemoryAdminStore(),
});

describe('API skeleton', () => {
  it('GET /health returns 200', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('unknown route returns 404 in the error shape', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'not_found', message: 'Not found' } });
  });

  it('bad JSON returns 400 in the error shape', async () => {
    const res = await request(app).post('/health').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_json');
  });
});

describe('error handler', () => {
  const probe = express();
  probe.get('/http', () => {
    throw new HttpError(403, 'forbidden', 'Not allowed');
  });
  probe.get('/zod', () => {
    z.object({ a: z.string() }).parse({});
  });
  probe.get('/crash', async () => {
    throw new Error('secret internals');
  });
  probe.use(errorHandler);

  it('maps HttpError to its status', async () => {
    const res = await request(probe).get('/http');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: { code: 'forbidden', message: 'Not allowed' } });
  });

  it('maps Zod errors to 400', async () => {
    const res = await request(probe).get('/zod');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_input');
  });

  it('hides internal errors (async throw reaches the handler in Express 5)', async () => {
    const spy = console.error;
    console.error = () => {};
    const res = await request(probe).get('/crash');
    console.error = spy;
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });
});
