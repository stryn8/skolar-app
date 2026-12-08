# Build phases (v1, 2026-12-07)

We build one phase at a time. Each phase is split into small goals. A goal is done only when its test passes. A phase is done only when every goal is done and its phase check passes. Then we move on.

Status key: [ ] not started, [~] in progress, [x] done.

## Phase 1. Workspace and shared calculators (done 2026-12-07)
Needs: Node 24, pnpm. Nothing else.
- [x] 1a. pnpm workspace: root package.json scripts (test, typecheck, lint), pnpm-workspace.yaml, tsconfig.base.json, eslint config.
  Test: `pnpm install` works; `pnpm typecheck` and `pnpm lint` run.
- [x] 1b. packages/shared: attendance (percentage, zone, skip), grades (marks to grade, pass checks), SGPA/CGPA. Duty/NCC credit not modelled (D5).
  Test: `pnpm --filter @skolar/shared test`: every worked example in docs/api-and-tests.md section 4, plus T = 0, exactly 75.00 and 65.00, grade band edges 35/50/60/70/80/90, Ab.
- [x] 1c. apps/api skeleton: Express 5, ESM, central error handler, `GET /health`.
  Test: Vitest + supertest: /health returns 200; unknown route returns `{ error: { code, message } }`.
- [x] 1d. apps/mobile skeleton: Expo SDK 58, Expo Router, package `com.skolar.app` (was `com.skolar` until 2026-12-07), icon from `legacy-assets/launcher/Icon-1024.png`, splash, Lexend fonts, `src/theme.ts`, one placeholder screen that imports from shared.
  Test: `pnpm --filter mobile typecheck`; `npx expo config` resolves; `npx expo export --platform android` bundles; expo-doctor 20/20. (Emulator run is phase 2.)
- [x] 1e. Stop hook from docs/SETUP.md Part F.
Phase check: `pnpm typecheck`, `pnpm lint`, `pnpm test` all green.

## Phase 2. Android toolchain (done 2026-12-07)
- [x] 2a. Android SDK in `D:\Software\sdk` (ANDROID_HOME), emulator `Pixel_9` (API 37, Google Play) in `D:\Software\avd` (ANDROID_AVD_HOME). Test: `adb devices`, `emulator -list-avds`.
- [x] 2b. First dev build. Test: `pnpm --filter mobile android` opens the placeholder screen with the Skolar icon and splash. Also passes from a fresh `expo prebuild --clean`.
Machine notes (Windows):
- pnpm uses `nodeLinker: hoisted`, and the native build uses CMake 4.1.2 (ninja 1.12). The NDK default CMake 3.22.1 ships ninja 1.10, which fails on paths over 260 characters.
- `apps/mobile/plugins/withAndroidBuildFixes.js` re-applies the CMake path and low-memory Gradle settings on every prebuild. Set `ANDROID_CMAKE_DIR` to override the CMake it picks.
- Never start Metro with `CI=1` set: Expo then turns off file watching and Fast Refresh, so the app keeps running old code. Start it with `pnpm --filter mobile exec expo start`.
- Close Android Studio while building: Gradle plus the emulator need most of the 16 GB.
- Android 17 asks for "nearby devices" on first launch of a debug build (ACCESS_LOCAL_NETWORK, added by React Native for Metro). Release builds do not ask.

## Phase 3. Database
Needs: Supabase project, answers to D1 (timings, days, rooms) and D2 (seed content, demo Gmails).
- [x] 3a. Prisma 7 setup (prisma.config.ts, adapter-pg). Test: `prisma validate`; `prisma migrate status` reaches the session pooler (DIRECT_URL); `pnpm --filter api db:check` connects through adapter-pg (DATABASE_URL). Done 2026-12-07.
  Notes: env is loaded by `apps/api/src/load-env.ts` from `apps/api/.env`, falling back to the repo root `.env`. `prisma generate` runs on `pnpm install` and works without a `.env`.
- [x] 3b. Schema from open-decisions section C, first migration with RLS on every table. Test: migration applies; Supabase advisors show no RLS warnings. Done 2026-12-07.
  Result: migrations `init` (17 tables, 7 enums, check constraints, RLS on all 18 tables incl. `_prisma_migrations`, all grants revoked from anon/authenticated) and `fk_indexes`. Security advisor: only "RLS enabled, no policy" (intended: deny all). Performance advisor: only "unused index" (empty tables). `prisma migrate diff` shows no drift.
- [x] 3c. Before User Created allow-list function (migration). Test: SQL check accepts a seeded email and rejects an unknown one. Done 2026-12-07.
  Result: `public.hook_before_user_created` (SECURITY DEFINER, empty search_path, execute only for supabase_auth_admin). `pnpm --filter api db:check-hook` passes 6 checks in a rolled-back transaction: grants, student email, teacher email, mixed case and spaces, unknown email (403), no email (403). Owner step: register it in the dashboard (docs/SETUP.md, Supabase).
  Note: Prisma 7 `migrate dev` no longer runs `generate`; `db:migrate` runs both.
- [x] 3d. Seed script. Test: `db:seed` runs twice without errors; row counts match the plan. Done 2026-12-07.
  Result (seeded on Mon 2026-12-07): 30 students, 6 teachers, 8 subjects, 3 sections, 240 enrollments, 19 slots, 231 sessions (183 Held, 38 Scheduled, 7 Cancelled, 2 Extra, 1 Rescheduled), 4,965 attendance records, 525 lab records, 120 marks, 180 past-semester rows, 101 syllabus items, 7 notifications, 4,968 audit rows. Same counts and same content checksums on every run; sign-in links and push tokens survive a reseed.
  Demo student: Theory A 25/29 = 86.21% green (can skip 4), Theory B 20/29 = 68.97% amber, Theory C 24/40 = 60.00% red, everything else green; past semesters 900 credit points over 112 credits.

Phase check (3): `pnpm --filter api db:migrate` up to date, `db:check`, `db:check-hook`, `db:seed` twice, plus `pnpm typecheck`, `pnpm lint`, `pnpm test`. Passed 2026-12-07.

## Phase 4. API core
- [x] 4a. Token middleware (jose) and `/me` with first-sign-in linking. Test: T13, T15. Done 2026-12-07.
  Result: `src/auth/` (token check, identity lookup, Prisma store), `src/middleware/auth.ts` (`authenticate`, `requireRole`, `authOf`), `GET /me`. 20 auth tests with a local ES256 key: T15 (no token, malformed, expired, untrusted key, wrong issuer/audience, anon role, no email, HS256), T13 (unknown email, email removed after linking, student+teacher clash), linking once, re-linking, masked email, role ignores token claims, role check, 503 when keys are unreachable. Live: real JWKS rejects a forged token with 401; Prisma store link/unlink checked on fake rows.
  Rules: the token's email is looked up in admin data on every request, so removing an email blocks access at once. A new Supabase user id with the same email re-links the row (Supabase emails are unique, so the old user is gone). End-to-end T13 with a real Google account comes in phase 5.
- [x] 4b. Backup code endpoints. Test: T7, T8. Live run done 2026-12-08 (real code by email, verify, wrong code refused).
  Built 2026-12-07: `POST /auth/code/request` and `/verify` (`src/routes/auth-code.ts`, Supabase calls in `src/auth/sign-in-codes.ts`). 17 tests: T7 (wrong and expired code), T8 (no code sent, same reply), stable made-up hint for unknown numbers, teacher email path, send failure stays neutral, unknown number looks like a wrong code and is slowed to 800 ms, rate limits (3 requests and 5 checks per reg no, 10 and 20 per address, per 15 minutes) that treat known and unknown numbers the same.
  Left: owner adds `CODE_HINT_SECRET` and the Supabase email settings (docs/SETUP.md), then a live run with the demo student.
- [x] 4c. Sessions today, timetable, cancel / reschedule / extra / room. Test: T2, T3, T14.
- [x] 4d. Attendance and lab-record batch writes (idempotent, audit log). Test: T4 (server side), T5, T11.
- [x] 4e. Attendance summary and subject detail. Test: T6, T9, T12 (plus T11 first-lab rule, unmarked sessions not counted, 404 for a subject not enrolled). Checked against the live database: the API matches the seed printout.

## Phase 5. Mobile sign-in
Needs: Google OAuth client IDs, Supabase Google provider, Resend SMTP.
- [x] 5a. Splash and login look (legacy-port-spec). Test: screenshot check on emulator.
  Done 2026-12-08. Design system in `src/theme.ts` (colours, Lexend type scale, spacing, radii, motion) and `src/ui/` (AppText, Button, TextField, CodeInput, OrDivider, Card, Wordmark, Toast, HomeHeader, ProfilePanel). Splash held until fonts and the saved session are ready; `Stack.Protected` sends each role to its home. One intro moment: the wordmark rises from the splash position and the card fades in (skipped when reduce motion is on). Screens: `app/sign-in.tsx` (Google, reg-no step, teacher email step, 6-digit code with 60 s resend wait), placeholder `app/student` and `app/teacher` homes with Sign out. Checked by emulator screenshots.
- [x] 5b. Google sign-in. Test: demo student and demo teacher land on their home screens; unknown Google account shows the toast.
  Plumbing done 2026-12-07 (no UI yet): `src/config.ts`, `src/lib/supabase.ts` (sign-in only, session in SecureStore split into chunks), `src/lib/api.ts` (token, one refresh on token_expired, 75 s timeout for Render wake-up), `src/auth/session.ts` (Zustand, /me cached for offline start), `src/auth/sign-in.ts` (Google, code request and verify, final error wording). Packages: supabase-js, @react-native-google-signin/google-signin 17 (free version), expo-secure-store, react-native-url-polyfill, zustand, zod.
  Debug keystore SHA-1 (Expo's standard debug key): 5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25
  Needs from owner: Google Cloud Web and Android client IDs, Supabase Google provider, apps/mobile/.env.
  2026-12-08: Google sign-in opened the right home for the demo student and the demo teacher on the emulator; an unregistered Google account was refused with the toast.
- [~] 5c. Reg-no / email code backup. Test: code arrives, verify signs in, wrong code refused.
  Student path checked on the emulator 2026-12-08: code arrived, verify opened the student home, Sign out went back to sign-in, wrong code showed "That code is wrong or has expired." Teacher email path: app and API work (hint now masks the typed email), but Resend test mode refuses to send to the teacher address; live test waits for a verified domain (open decision D4).

## Phase 6. Student dashboard
- [x] 6a. Ring component. 6b. Dashboard from `/attendance/summary`. 6c. Subject detail with session list, pull to refresh.
  Checked on the emulator 2026-12-08 as the demo student: overall 135/171 = 78.95%, Theory B amber with the condonation note, Theory C 25/41 red ("Need to attend 23 classes"), Lab A shows record status and an Extra class. Subject screen shows classes as a month calendar (green present, red absent, outline cancelled or moved; tap a date for its classes). Profile and sign out work. Offline cache is still to come.
  Test: numbers on screen match the seed and the shared calculators.

## Phase 7. Teacher side
- [x] 7a. Today and full timetable: week strip (Mon to Fri) with class cards; timetable one day at a time, P1 to P7, own classes outlined green, free slots shown.
- [x] 7b. Cancel / move / extra class / room change from bottom sheets. Clashes are allowed; the sheet names the classes already in that slot. Periods that would run past P7 are greyed out.
- [x] 7c. Attendance sheet (T1): starts all present, double tap = absent, tap = attendance-so-far card (ring, zone, last five), hold = student info, live counter, undo toast. Lab classes get a Submissions tab with the same gestures.
- [x] 7d. Offline outbox and sync (T4): marks and unsent batches live in expo-sqlite; one sync at a time, oldest first, retry with backoff, "Pending sync" until the server confirms. Checked on the emulator with Wi-Fi and data off, then back on. Local data is cleared on sign-out.

## Phase 8. Labs, syllabus, grades, notifications
- [x] 8a. Submissions tab. 8b. Syllabus (students and teachers). 8c. Grades with rings and SGPA/CGPA (T10).
- [x] 8e. Admin dashboard (apps/admin, 2026-12-08): overview, marks release, read-only students, teachers and subjects. Real `Admin` role, email-code sign-in.
- [x] 8f. Teacher marks entry (2026-12-08): Profile > Enter marks lists the teacher's subjects (`GET /marks`); the marks sheet (`GET /marks/:subjectId`) shows each student's total and grade, worked out with the shared rules; saving is `PUT /marks/:subjectId` (Draft); "Send for release" is `POST /marks/:subjectId/submit`. Marks entry needs a connection. Checked on the emulator 2026-12-08: typed marks for one student (live total and grade), sent 30 for release, sent rows locked, Project I appeared on the admin "Marks to release" page.
- [x] 8g. Student screens work offline (2026-12-08): the attendance summary and subject screens keep a copy in expo-sqlite and show "Offline. Showing the ... saved at ..." when the server cannot be reached. The home screen saves every subject's classes in the background, so subjects never opened still open offline. Checked on the emulator with Wi-Fi and data off.
- [~] 8d. Notifications: the in-app list and the Notification rows are done. Push to the phone (Expo + Firebase, FCM V1 key) is left for later, as the owner decided on 2026-12-08.

## Phase 9. Deploy and demo
- [~] 9a. API on Render. `render.yaml` (Blueprint) is ready: free web service, Singapore, health check `/health`, secrets typed in on Render. Needs from owner: push the branch to GitHub, create the Blueprint on Render, enter the secrets, then set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` and `API_URL` in `apps/admin/.env.local` to the Render URL.
- [ ] 9b. Demo checklist run end to end: `docs/demo-checklist.md`.
