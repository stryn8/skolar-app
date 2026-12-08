# Skolar

Role-based academic app for VSSUT, Burla (Student / Teacher / Admin): per-session attendance, timetable changes, lab-record tracking, syllabus, grades with SGPA/CGPA. Android first; iOS later from the same code.

Status: prototype with dummy data, built for a pitch and the Project-I viva. The Project-I report describes every feature as already built, so every feature listed in `docs/skolar-context.md` must exist in the demo.

## Where the context lives
- `docs/skolar-context.md`: full product spec and every decision. Read it before starting any new feature.
- `docs/api-and-tests.md`: endpoint list, test scenarios, worked examples (use them as unit tests).
- `docs/legacy-port-spec.md`: exact look of the splash, login and student dashboard to copy from the old app.
- `docs/open-decisions.md`: things not decided yet. If a task touches one, ask before choosing.
- `legacy-assets/`: logo, splash, icons and Lexend fonts copied from the old repo.
- The old repo github.com/stryn8/Skolar is design reference only. Never copy its code, auth, data model or dummy data.

## Layout (pnpm workspace, no Turborepo)
- `apps/mobile`: Expo SDK 58, React Native, TypeScript, Expo Router, expo-sqlite, TanStack Query, Zustand, react-native-gesture-handler 3, Reanimated, expo-notifications, supabase-js (auth only)
- `apps/api`: Node 24, Express 5, TypeScript (ESM), Zod, Prisma ORM 7, jose (JWT check)
- `packages/shared`: types, Zod schemas shared with the app, and pure calculators (zones, skip, grades, SGPA/CGPA)
- `apps/admin`: Next.js 16 admin dashboard (overview, marks release, read-only lists of students, teachers and subjects). Signs in with the email code, calls only the Express API (`/api/*` rewrite) with the admin's token. Admin rows live in the `Admin` table; other admin data still comes from the seed script.

## Commands (create these scripts in step 1 and keep them working)
- Install: `pnpm install`
- All tests: `pnpm test` (Vitest in packages/shared and apps/api)
- Typecheck: `pnpm typecheck`
- Lint: `pnpm lint`
- API dev server: `pnpm --filter api dev`
- Admin dashboard: `pnpm --filter admin dev` (http://localhost:3002; needs the API running)
- Database: `pnpm --filter api db:migrate` (prisma migrate dev), `pnpm --filter api db:seed`
- Android dev build on the emulator: `pnpm --filter mobile android` (runs `npx expo run:android`)
Before saying a task is done: run typecheck and the tests for the packages you touched, and say what you ran.

## Rules that must never break
1. Attendance is stored per class session (AttendanceRecord on ClassSession), never as totals.
2. Session status is Scheduled, Held, Cancelled, Extra or Rescheduled. Percentage = attended / (held + extra). Cancelled sessions are left out of the total. Only Present or Absent.
3. The API takes identity from the verified Supabase access token, never from the URL or body. Every endpoint checks token, then role, then ownership. Roles come from admin data (Student / Teacher tables), never from the user.
4. The mobile app never reads or writes database tables through supabase-js. It uses supabase-js only for sign-in and session refresh; all data goes through the Express API.
5. Every attendance edit is allowed for the whole semester and writes an AuditLog row.
6. Attendance and lab-record writes are idempotent: each batch carries an idempotency key with a unique index.
7. Marks move Draft, then Submitted, then Released. Students never see Draft or Submitted marks.
8. Never reveal whether a registration number or email exists, and never show a full email (mask it).
9. Prisma Migrate is the only way the schema changes. Do not change tables through the Supabase dashboard or MCP.

## Sign-in (Supabase Auth)
- Main button: Continue with Google (students and teachers). Native Google Sign-In gives an ID token, then `supabase.auth.signInWithIdToken({ provider: 'google', token })`.
- Backup for students: "Use registration number instead". The API looks up the email in the admin contact table and asks Supabase to email a 6-digit code (sent through Resend over SMTP). The API verifies the code and returns the session; the app calls `setSession`.
- Backup for teachers: "Use email code instead", same flow with the teacher email on file.
- Only emails present in admin data may sign in: a Supabase "Before User Created" hook rejects unknown emails, and the API also returns 403 when a verified token's email is not in admin data.
- On first request the API links the Supabase user id to the matching Student or Teacher row.
- Google sign-in needs a development build, not Expo Go.

## Formulas (VSSUT B.Tech regulations 2024-25; live in packages/shared with tests)
- Attendance rule is per subject (Clause 7). Zones: green 75% and above, amber 65% to below 75% (condonation possible only through the committee), red below 65% (cannot sit the end-sem exam).
- Skip calculator, A attended of T held: if A/T >= 0.75, safe skips x = floor((A - 0.75T) / 0.75); otherwise classes to attend in a row y = ceil((0.75T - A) / 0.25). Implement with integers to avoid float errors: use 4A >= 3T for the test, x = floor((4A - 3T) / 3), y = 3T - 4A. T = 0 means "No classes yet".
- Grade points: O 90+ = 10, A+ 80 to <90 = 9, A 70 to <80 = 8, B+ 60 to <70 = 7, B 50 to <60 = 6, C 35 to <50 = 5, F below 35 = 0, Ab (absent) = 0. There is no "P" grade.
- Credit point = credit x grade point. SGPA = semester credit points / semester credits. CGPA = all credit points so far / all credits so far. Round both to 2 decimals. Percentage = (CGPA - 0.5) x 10.
- Theory pass: at least 15/50 in end-sem and 35/100 overall.

## Attendance screen (teacher)
List starts all green (present). Double tap = absent (double tap again to undo). Long press = student info (name, photo). Single tap = peek card (attendance so far with zone colour, last five classes P/A, lab-record status). Use the Gesture Handler 3 hook API: `useTapGesture` for single and double (`numberOfTaps: 2`), combined with `useExclusiveGestures(doubleTap, singleTap)` so the double tap wins. Live counter "Present 58 of 60" and an undo toast. Submissions tab: lab records only, not on the first lab session, same gestures, double tap = not submitted.

## Conventions
- TypeScript strict everywhere. Zod validates every API input. Shared request and response schemas live in packages/shared.
- Prisma 7: generator `prisma-client` with an `output` path, `prisma.config.ts` holds the CLI (migration) connection URL, runtime uses `@prisma/adapter-pg` with the pooled URL. API package is ESM.
- Secrets live in `.env` files that are never committed. `.env.example` lists every variable.
- Design: background #0A0A0A, surface #1B1A1D, primary green #22B455, amber #F59E0B, red #BF0000, text #FFFFFF, muted #797D81. Font Lexend only. Custom ring component (react-native-svg + Reanimated), no circular-progress library.
- Words in the UI and docs: simple everyday words. Never "roster": say "student list" or "attendance sheet". Say "Can skip" instead of "Bunkable".
- Do not invent real student data, real subject names or real timings. Use the dummy seed and ask when something is missing.

## Gotchas
- Push notifications and Google sign-in do not work in Expo Go. Use the development build on an Android Studio emulator with a Google Play system image.
- Supabase direct database connections may be IPv6 only. If `prisma migrate` cannot connect, use the session pooler URL for migrations.
- Render free web services sleep after 15 minutes idle and take about a minute to wake. The app must keep working from its local SQLite copy meanwhile.
- `expo-notifications` shows foreground notifications by default in SDK 58.
