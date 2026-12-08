# API endpoints, test scenarios and worked examples (v2, 2026-12-07)

## 1. Main API endpoints (JSON; every input validated with Zod)
Sign-in itself happens in the app with Supabase Auth (Google). The API only handles the backup code path and everything after sign-in.

| Endpoint | Role | Purpose |
|---|---|---|
| POST /auth/code/request | Anyone (rate limited) | Backup sign-in: body `{ regNo }` (student) or `{ email }` (teacher). Asks Supabase to email a 6-digit code to the email on file. Always the same neutral reply with a masked email hint. |
| POST /auth/code/verify | Anyone (rate limited) | Body `{ regNo or email, code }`. Verifies with Supabase and returns `{ access_token, refresh_token }` for `supabase.auth.setSession`. |
| GET /me | Any signed-in | Profile and role from the token; links the Supabase user to the Student/Teacher row on first call. |
| GET /sessions/today | Student, Teacher | Today's classes (with status and room). |
| GET /timetable | Teacher | Full timetable for finding a free slot. |
| POST /sessions/:id/cancel | Teacher (own slot) | Cancel a class. |
| POST /sessions/:id/reschedule | Teacher (own slot) | Move to new date, slot, room (no approval, clashes allowed). |
| POST /sessions/extra | Teacher | Add an extra class. |
| PATCH /sessions/:id/room | Teacher (own slot) | Change the room. |
| GET /sessions/:id/students | Teacher (own slot) | Student list for the session (with peek-card data). |
| PUT /sessions/:id/attendance | Teacher (own slot) | Save attendance; idempotent batch with idempotency key. |
| PUT /sessions/:id/lab-records | Teacher (own slot) | Save lab-record submission (lab sessions, not the first). |
| GET /attendance/summary | Student | Per-subject percentage, zone, skip numbers, overall. |
| GET /attendance/subjects/:subjectId | Student | Session-by-session list behind one percentage. |
| GET /subjects/:id/syllabus | Student, Teacher | Modules, topics, experiments. |
| GET /marks | Teacher | Own subjects with how many marks are Draft, Submitted and Released. |
| GET /marks/:subjectId | Teacher (teaches it) | Marks sheet for own classes: parts, each student's marks, total and grade. |
| PUT /marks/:subjectId | Teacher | Save raw marks (Draft). |
| POST /marks/:subjectId/submit | Teacher | Send marks for release. |
| GET /grades | Student | Released grades, SGPA, CGPA. |
| GET /notifications | Student, Teacher | Notification history. |
| POST /devices | Student, Teacher | Register an Expo push token. |
Admin endpoints (role Admin): GET /admin/overview, GET /admin/marks/pending, POST /admin/marks/:subjectId/release, GET /admin/students, GET /admin/teachers, GET /admin/subjects. Editing admin data (students, sections, rooms, timetable, syllabus) comes later; for the prototype the seed script fills it.

## 2. Notification events
Class cancelled, rescheduled, extra class, room change (to the section or lab batch); low attendance (to the student, when a subject crosses below 75% or 65%); grade released (to students of the subject).

## 3. Test scenarios (intended behaviour)
- T1 Double tap on a present student: row turns red, counter drops by one, undo toast appears.
- T2 Teacher cancels a class: session leaves the total; section gets a push message.
- T3 Reschedule into a slot that already holds another class: saved without approval, clash allowed, students notified.
- T4 Mark with network off, then back on: saved locally with a pending badge; uploaded once; a retry creates no duplicates.
- T5 Edit attendance from an earlier week: allowed; audit log records who, what, when.
- T6 Student asks for another student's attendance: rejected by the ownership check.
- T7 Wrong or expired backup code: rejected; no session returned.
- T8 Reg no missing from the contact table: no code sent; the same neutral message as for a real number.
- T9 Percentage of exactly 75.00: green. Exactly 65.00: amber.
- T10 Marks in Draft or Submitted: invisible to students until Released.
- T11 Lab-record mark on the first lab session: not available; applies from the second.
- T12 Student below 65%: red zone with the "not eligible" note.
- T13 Google account whose email is not in admin data: sign-in refused (hook), and any token with an unknown email gets 403 from the API.
- T14 Teacher tries to change a session of another teacher's slot: 403.
- T15 Request with no token or an expired token: 401.

## 4. Worked examples (unit tests for packages/shared)
Attendance and skip:
- T = 40 held (cancelled not counted), A = 32: 80% green; x = floor((32 - 30) / 0.75) = 2. Check: 32/42 = 76.2% (still at least 75), 32/43 = 74.4% (below).
- T = 36, A = 24: 66.67% amber; y = ceil((27 - 24) / 0.25) = 12. Check: 36/48 = 75% exactly.
- T = 36, A = 20: 55.56% red.
- T = 0: no percentage yet (show "No classes yet"), no zone, skip 0.
Marks to grade: mid 24/30, end 38/50, TA 16/20 = 78/100 -> A (8 points). Pass checks: end-sem 38 >= 15 and total 78 >= 35.
SGPA/CGPA (illustrative): Theory1 3 cr A+ (9) = 27.0; Theory2 3 cr A (8) = 24.0; Theory3 4 cr O (10) = 40.0; Sessional 1.5 cr B+ (7) = 10.5; Project-I 3 cr A (8) = 24.0. Credit index 125.5 over 14.5 credits -> SGPA 8.66. With earlier semesters at index 900 over 112 credits: CGPA = 1025.5 / 126.5 = 8.11; percentage = (8.11 - 0.5) x 10 = 76.1.
