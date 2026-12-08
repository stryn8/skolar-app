# Data model draft, defaults taken, and open decisions (v2, 2026-12-07)

## A. Decided on 2026-12-07
- Auth: Supabase Auth. Google sign-in is the main way in for students and teachers; emailed 6-digit code is the backup (reg no for students, email for teachers).
- Old intro screen: dropped.
- Admin data for the prototype: seed script only. Decided 2026-12-08: a first Next.js admin dashboard exists (overview, marks release, read-only lists) with a real admin role (`Admin` table, email-code sign-in, `DEMO_ADMIN_EMAIL` in apps/api/.env). Editing admin data (students, timetable, syllabus) in the dashboard comes later.
- Development: Claude Code in a local terminal; app tested on an Android Studio emulator.

## B. Defaults taken (change any of these before the agent builds on them)
- Expo SDK 58 (the plan said 57 or later; 58 is current).
- Prisma ORM 7 (8 is still a release candidate).
- Node 24.
- Android package name `com.skolar.app` (iOS bundle id the same). Changed 2026-12-07 from `com.skolar`, which is the owner's earlier Skolar app.
- Amber zone colour #F59E0B (the old theme had only green and red).
- Login card: Google button widened to full width with text, because it is now the main action.
- Teacher backup sign-in: email code to the teacher email on file.
- Overall attendance ring kept on the dashboard as information; eligibility shown per subject.

## C. Data model (built 2026-12-07; the source of truth is now `apps/api/prisma/schema.prisma`)
Additions to the sketch below, made while writing the schema:
- ClassSession also stores subject, section, teacher, period, periods (a lab spans 3) and room, and its slot is optional, because extra classes have no slot and reschedules and room changes differ from the slot. Unique (slot, date).
- TimetableSlot has `periods` (default 1).
- Marks: one row per enrollment, plus submittedAt and releasedAt. Grade is stored with the shared spellings (O, A+, ..., Ab).
- Notification and Device point at exactly one student or one teacher (check constraint).
- AuditLog: actorKind (Teacher / Admin / Seed / System) plus an optional actor teacher.
- IdempotencyKey also stores the teacher, so one teacher can never replay another's key.
- Emails are stored lower-case (check constraint). Ids are UUID v7.

Original sketch:
- Contact: regNo, email (Gmail used for Google sign-in), phone
- Student: regNo, name, branch, semester, photoPath, authUserId (linked on first sign-in)
- Teacher: name, email, department, authUserId
- Subject: code, name, type (theory / lab / project / seminar), credits
- Section: name, strength, type (class or lab batch), parentSectionId (lab batch -> class)
- Enrollment: student, section, subject, semester
- TimetableSlot: weekday, period, room, teacher, section, subject
- ClassSession: date, slot, room, status (Scheduled / Held / Cancelled / Extra / Rescheduled), movedFromSessionId
- AttendanceRecord: session, student, status (present / absent), updatedBy, updatedAt; unique (session, student)
- LabRecord: session, student, submitted (bool); unique (session, student)
- Marks: enrollment, components (JSON per subject type), total, grade, state (Draft / Submitted / Released)
- SyllabusItem: subject, module, topic, isExperiment, order
- Notification: recipient, type, title, body, createdAt, readAt
- AuditLog: actor, entity, entityId, before, after, createdAt
- Device: user, expoPushToken
- IdempotencyKey: key (unique), requestHash, response, createdAt
- SemesterResult (added 2026-12-07): student, semester, credits, creditPoints, sgpa; unique (student, semester). One row per finished past semester, entered by admin. CGPA = (sum of past creditPoints + current semester's released creditPoints) / (sum of matching credits).
Relations: Contact 1:1 Student; Student 1:N Enrollment; Student 1:N SemesterResult; Section 1:N Enrollment; Enrollment 1:N Marks; Section 1:N TimetableSlot; TimetableSlot 1:N ClassSession; ClassSession 1:N AttendanceRecord; ClassSession 1:N LabRecord; Teacher 1:N TimetableSlot; Subject 1:N SyllabusItem.

## D. Still open (the agent must ask, never guess)
1. ~~Period timings, working days and the room list.~~ Decided 2026-12-07: fake placeholders, see docs/seed-data.md (Mon to Fri, P1 to P7, 7 rooms).
2. ~~Dummy seed content.~~ Decided 2026-12-07: all fake, see docs/seed-data.md (30 students, 6 teachers, 8 fake subjects, 10 weeks of history). Demo Gmail addresses live only in `apps/api/.env` and `CLAUDE.local.md`, never in git.
3. ~~App icon.~~ Decided 2026-12-07: owner supplied `legacy-assets/launcher/Icon-1024.png`.
4. Sending domain for Resend (needed before codes can reach other people's inboxes; without it, test codes only reach your own Resend account email). For now (2026-12-07): no domain; the demo student account uses the owner's Resend sign-up email (`DEMO_STUDENT_EMAIL` in `.env`), sender `onboarding@resend.dev`. The demo teacher cannot receive codes until a domain is verified; teachers use Google sign-in. Confirmed 2026-12-08: Resend refused the demo teacher code (550, test mode sends only to the owner address); owner chose to leave this until a domain is available.
5. Duty, sports, NCC and NSS attendance (up to 10% with prior permission): not modelled.
6. Hosting beyond free tiers before any real use (Render sleeps; Supabase pauses after a week idle and has no automatic backups).
7. Whether the report's Section 3.4 should also mention Google sign-in.
