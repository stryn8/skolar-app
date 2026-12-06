# Legacy repo assessment: github.com/stryn8/Skolar

Decision: build the new Skolar from scratch. Treat the old repo as reference material only. Do not continue from it.
Checked: 2026-12-06 (read-only clone, branch main, 1 commit dated 2025-06-13, about 2,500 lines of app code).

## What the old repo is
A student-only prototype. Bare React Native CLI 0.79.2 (React 19) app plus an Express 5 / Prisma 6 / Postgres backend in `backend/`. Backend deployed at skolar.onrender.com.
- Screens: LetsGo (intro), Login, RegNo, Home, Grade, Profile (React Navigation, zustand auth store, AsyncStorage).
- Backend endpoints: POST /auth/login, POST /auth/google, GET /student/:regNo/attendance, GET /student/:regNo/check.
- Tables: User, Student, Subject, Attendance (attended + total per student and subject).

## Why not continue from it
- Attendance is stored as totals, not per session. The plan needs per-session records with Held / Cancelled / Extra / Rescheduled.
- Student role only. No Teacher or Admin, no timetable, rooms, sections, lab batches, marks release, syllabus, notifications or audit log.
- Bare RN CLI, not Expo. No expo-sqlite, so no offline marking or outbox sync.
- Home and Grade screens read hard-coded arrays in `src/data/fetchedData.js`. They never use API data. The owner's name is hard-coded in `variables.js`.
- Auth problems: POST /auth/login creates an account for any unknown email and password; login is not linked to a registration number; the attendance and reg-no-check endpoints need no token and take the reg no from the URL.
- Probable bug: the attendance route includes `attendance` but the Prisma relation is named `attendances` (read in code, not run).
- Plain JavaScript backend (no TypeScript, no Zod). One render test.

## What is carried over (look only)
- Boot splash, login screen and student dashboard look: see docs/legacy-port-spec.md.
- Theme: background #0A0A0A, primary #22B455, surface #1B1A1D, warn #BF0000, white text.
- Lexend fonts, the green "Skolar" wordmark (SkolarSplash.svg), launcher icons and small icons: copied into legacy-assets/.
- The skip-calculator formulas in the old `Home.js` match the plan and move into packages/shared with tests.

## Not carried over
- Intro screen (dropped), React Navigation code, react-native-animatable, react-native-snackbar, react-native-circular-progress-indicator, Futura and Vaticanus fonts (licence unclear), the hard-coded name, Instagram/GitHub links and Pinterest avatar, and all dummy grade data.
