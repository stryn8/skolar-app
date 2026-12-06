# Data model draft, defaults taken, and open decisions (v2, 2026-12-07)

## A. Decided on 2026-12-07
- Auth: Supabase Auth. Google sign-in is the main way in for students and teachers; emailed 6-digit code is the backup (reg no for students, email for teachers).
- Old intro screen: dropped.
- Admin data for the prototype: seed script only; the Next.js admin comes later.
- Development: Claude Code in a local terminal; app tested on an Android Studio emulator.

## B. Defaults taken (change any of these before the agent builds on them)
- Expo SDK 58 (the plan said 57 or later; 58 is current).
- Prisma ORM 7 (8 is still a release candidate).
- Node 24.
- Android package name `com.skolar` (same as the old app).
- Amber zone colour #F59E0B (the old theme had only green and red).
- Login card: Google button widened to full width with text, because it is now the main action.
- Teacher backup sign-in: email code to the teacher email on file.
- Overall attendance ring kept on the dashboard as information; eligibility shown per subject.

## C. Data model draft (fields are a starting sketch; confirm before the first migration)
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
Relations: Contact 1:1 Student; Student 1:N Enrollment; Section 1:N Enrollment; Enrollment 1:N Marks; Section 1:N TimetableSlot; TimetableSlot 1:N ClassSession; ClassSession 1:N AttendanceRecord; ClassSession 1:N LabRecord; Teacher 1:N TimetableSlot; Subject 1:N SyllabusItem.

## D. Still open (the agent must ask, never guess)
1. Period timings, working days and the room list (use clearly fake placeholders until given).
2. Dummy seed content: how many students, which subjects (fake names or the real 7th-sem IT list?), how many weeks of history, and which demo accounts map to which of your Gmail addresses (you need one Gmail mapped to a student and one to a teacher to demo both sides).
3. App icon: only a 192 px launcher icon exists. Provide a 1024 px source, or let the agent redraw the green "S" as SVG.
4. Sending domain for Resend (needed before codes can reach other people's inboxes; without it, test codes only reach your own Resend account email).
5. Duty, sports, NCC and NSS attendance (up to 10% with prior permission): not modelled.
6. Hosting beyond free tiers before any real use (Render sleeps; Supabase pauses after a week idle and has no automatic backups).
7. Whether the report's Section 3.4 should also mention Google sign-in.
