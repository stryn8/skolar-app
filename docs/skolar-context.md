# Skolar: full project context (single source of truth)

Owner: Ranbeer Singh (DexLabs), B.Tech IT 7th sem, VSSUT Burla. Project-I supervisor: Ms. Alina Mishra.
Status: pre-build. The Project-I report is written as if the app exists, so a working prototype with dummy data must exist before any viva. Last updated: 2026-12-07.

## 1. What Skolar is
A role-based academic app (Student / Teacher / Admin) that replaces paper attendance and records at VSSUT.
- Students and teachers: Android app (React Native on Expo). iOS can follow from the same code if the university approves.
- Admin: web dashboard (described as complete in the report; for the prototype, admin data comes from a seed script). No HoD role.
- Rotating-QR attendance is future work, only if the university adopts the app.

## 2. Architecture (admin data is the backbone)
Admin enters once: students and contacts (email per reg no), teachers (email), subjects (type and credits), sections and lab batches, enrollments, timetable, rooms, class strength, marks, syllabus.
Mobile app -> HTTPS -> Express API (verifies Supabase token, role, ownership; Zod validation) -> Prisma -> Supabase Postgres. Files in Supabase Storage (signed URLs from the API). Supabase Auth handles sign-in; Resend delivers its emails over SMTP. Expo push sends notifications.
The app uses supabase-js only for sign-in. All data goes through the API.

## 3. Sign-in (decided 2026-12-07)
- Auth system: Supabase Auth.
- Main: "Continue with Google" for students and teachers (native Google Sign-In, then `signInWithIdToken`). The Google email must match the email in admin data; the server finds the reg no or teacher record from it, so students never type a reg no.
- Backup for students: "Use registration number instead" -> API finds the email in the admin contact table -> Supabase emails a 6-digit code (Resend SMTP) -> API verifies it and returns the session.
- Backup for teachers: email code to the teacher email on file.
- Unknown emails are blocked twice: Supabase "Before User Created" hook and an API check.
- Never reveal whether a reg no or email exists; mask emails.
- The report (Section 3.4, Figure 6) describes the reg no + emailed code path; it stays true as the backup.

## 4. Data model (main tables)
Student, Contact, Teacher, Subject, Section (class or lab batch), Enrollment, TimetableSlot, ClassSession, AttendanceRecord, LabRecord, Marks, SyllabusItem, Notification, AuditLog, Device (push tokens), IdempotencyKey, SemesterResult (past-semester totals for CGPA). Draft fields are in docs/open-decisions.md.
- Attendance is stored per session, never as totals.
- Session status: Scheduled / Held / Cancelled / Extra / Rescheduled. Cancelled sessions are left out of the total.
- Percentage = attended / (held + extra). Present / Absent only.
- Teachers can edit attendance for the whole semester; every edit goes to AuditLog.

## 5. Timetable and classes
Fixed period slots. A lab is its own subject with the same 75% rule. A class splits into two lab batches with separate lab schedules; theory classes are combined.
A teacher sees the entire timetable and can pick any date, slot and room, with no admin approval; clashes are allowed. Students are notified.

## 6. Attendance screen (teacher)
List starts all green (present).
- Double tap = absent (double tap again to undo). Live counter ("Present 58 of 60") and undo toast.
- Long press = student info (name, profile photo).
- Single tap = peek card: subject attendance so far with zone colour, last five classes (P/A), lab-record status.
- Separate Submissions tab: lab records only, same gestures, double tap = not submitted. For every lab session except the first. Students see their own lab-record status.

## 7. Offline marking
expo-sqlite is the local source of truth. Every change also writes an outbox row with an idempotency key (unique index). One sync manager, one sync at a time. "Pending sync" badge until the server confirms. The server skips repeated keys.

## 8. Attendance zones and skip calculator (VSSUT regulations, Clause 7)
- The 75% rule applies per subject (theory, sessional and project work).
- Green >= 75%: eligible. Amber 65 to <75%: condonation possible only through the committee. Red < 65%: cannot be condoned; cannot sit the end-sem exam.
- Skip calculator, A attended of T held: if A/T >= 0.75, safe skips x = floor((A - 0.75T)/0.75); else classes needed in a row y = ceil((0.75T - A)/0.25).
- Not modelled: duty, sports, NCC, NSS credit (up to 10% with prior written permission).

## 9. Grades (Clauses 10.3 and 12)
Grade table: O >= 90 (10); A+ 80 to <90 (9); A 70 to <80 (8); B+ 60 to <70 (7); B 50 to <60 (6); C 35 to <50 (5); F < 35 (0); Ab absent (0). There is no "P" grade.
Credit point = credit x grade point; credit index = sum; SGPA = semester credit index / semester credits; CGPA = all credit index / all credits; both rounded to 2 decimals; percentage = (CGPA - 0.5) x 10.
Marks parts: Theory 100 = Mid 30 + End 50 + TA 20 (5 attendance/involvement + 15 quiz/test/assignment); pass needs 15/50 end-sem and 35/100 total; 5 syllabus modules. Sessional 100 = day-to-day 80 (split equally per experiment) + final test 20; pass >= 50%. Seminar = report 20 + presentation 50 + viva 30. Project I/II = day-to-day 50 + report 10 + presentation 20 + viva 20. Credits: theory 2/3/4, sessional 1.5, seminar 1/1.5, Project-I 3, Project-II 6.
Project I and Seminar appear as attendance subjects. Teachers enter raw marks (feature exists, hidden in the demo). Release flow: Draft -> Submitted -> admin pending list -> Released. Students see rings filled by grade points out of 10.

## 10. Syllabus
Modules and topics for theory; list of experiments for labs. Same view for students and teachers; admin edits.

## 11. Notifications
Class cancelled, rescheduled, extra class, room change, low attendance, grade released. expo-notifications with the Expo push service (no per-message fee; about 600 per second per project). Android needs FCM V1 credentials uploaded to Expo. A copy is saved in the Notification table.

## 12. Tech stack (decided; versions checked 2026-12-07)
- Mobile: Expo SDK 58 (React Native 0.88; current release since 2026-10-15), TypeScript, Expo Router, expo-sqlite, TanStack Query, Zustand, react-native-gesture-handler 3 (hook API), Reanimated, react-native-svg, expo-notifications, expo-splash-screen, @react-native-google-signin/google-signin, @supabase/supabase-js. Custom ring component.
- API: Node 24, Express 5, TypeScript (ESM), Zod, jose (JWT check), Prisma ORM 7 with @prisma/adapter-pg (Prisma 8 is still a release candidate).
- Database and files: Supabase Postgres + Storage. Auth: Supabase Auth with Google provider and email codes. Email delivery: Resend (as Supabase's custom SMTP). API hosting: Render.
- Admin web: Next.js (after the prototype).
- Repo: pnpm workspace (apps/mobile, apps/api, packages/shared; apps/admin later). No Turborepo.
- Tests: Vitest for packages/shared and apps/api.
- Fonts: Lexend only. Logo is the green "Skolar" wordmark (SVG).
- Free-tier cautions: Render free sleeps after 15 min (about 1 min to wake); Supabase free pauses after a week idle, 500 MB DB, no automatic backups.
- Claude Code tools: Supabase MCP (scoped to the project, read-only), Resend and Render plugins or MCP, GitHub through the gh CLI. The Prisma MCP is not used (the hosted one manages Prisma Postgres only; the local one is archived).

## 13. Prototype scope (for the pitch)
Dummy data from a seed script. Show: Google sign-in (plus reg-no backup), today's classes, taking attendance (gestures, offline), reschedule/cancel/extra class, zones and skip calculator, lab submissions, syllabus, grades with rings and SGPA/CGPA, notifications.
Development runs locally: Claude Code in the terminal, app on an Android Studio emulator (Google Play image).

## 14. Style rules
Simple everyday words. Never "roster": say "student list" or "attendance sheet". "Can skip" instead of "Bunkable".

## 15. Deliverables so far
Project-I report (.docx, 37 pages, IEEE refs, 23 figures, screenshots are placeholders).

## 16. Old repo (github.com/stryn8/Skolar)
Build from scratch. Copy only the look of the boot splash, login screen and student dashboard (docs/legacy-port-spec.md) and the assets in legacy-assets/. The old intro screen is dropped. Reasons in docs/legacy-repo-assessment.md.
