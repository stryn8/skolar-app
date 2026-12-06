---
paths:
  - "apps/api/**"
  - "packages/shared/**"
---
# API and shared package rules

- Node 24 (24.3 or later), Express 5, TypeScript, ESM (`"type": "module"`). Async errors in Express 5 route handlers propagate to the error handler; keep one central error handler that returns `{ error: { code, message } }` and never leaks stack traces.
- Validate every body, query and params with Zod schemas imported from packages/shared.
- Auth middleware: read `Authorization: Bearer <supabase access token>`, verify with `jose` (`createRemoteJWKSet` on `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json`, check algorithms, issuer `https://<project-ref>.supabase.co/auth/v1` and audience). Then load the Student or Teacher row by Supabase user id (link by email on first request). Unknown email gives 403. Put `{ userId, role, studentId | teacherId }` on the request.
- Order of checks in every handler: token, role, ownership (a teacher may change only sessions of their own slots; a student may read only their own records).
- Backup sign-in endpoints (`POST /auth/code/request`, `POST /auth/code/verify`) are the only unauthenticated routes. They always answer with the same neutral message, are rate limited, and never reveal whether a reg no or email exists.
- Prisma 7: `prisma.config.ts` holds `DIRECT_URL` (or the session pooler URL) for migrations; runtime client uses `@prisma/adapter-pg` with `DATABASE_URL` (transaction pooler). Generated client goes to `src/generated/prisma` and is git-ignored. `.env` is loaded with dotenv; Prisma 7 does not load it automatically.
- Every Prisma migration that creates a table also runs `alter table ... enable row level security;` and grants nothing to `anon` or `authenticated`. The API connects as the database owner, so RLS does not block it; it only shuts the Supabase Data API door.
- The "Before User Created" auth hook is a Postgres function added through a Prisma migration (SQL); it allows only emails present in the contact or teacher tables. Registering the hook is a manual dashboard step (see docs/SETUP.md).
- Attendance and lab-record batch writes: one transaction, upsert per student, unique (sessionId, studentId), plus an `IdempotencyKey` table with a unique key. A repeated key returns the first result.
- Every attendance change writes AuditLog (who, session, student, before, after, time).
- Notifications: after cancel, reschedule, extra class, room change, low attendance crossing (75% or 65%) and grade release, insert Notification rows, then send through the Expo push API in batches. A push failure never fails the main request.
- Calculators in packages/shared are pure functions with Vitest tests covering every worked example in docs/api-and-tests.md, plus edges: T = 0, exactly 75.00%, exactly 65.00%, grade band edges (35, 50, 60, 70, 80, 90), absent.
