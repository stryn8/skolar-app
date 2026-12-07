# Dummy seed data (v1, 2026-12-07)

Everything here is fake and must look fake on inspection: no real VSSUT subject names, timings, rooms, people or registration numbers.
The seed is deterministic (fixed random seed), so every run gives the same data. Dates are relative to the day the seed runs, so the demo always has fresh history and classes today.

## Demo accounts
The two real Gmail addresses are never committed. The seed reads them from `apps/api/.env`:
- `DEMO_STUDENT_EMAIL`: the demo student (reg no `9900000001`)
- `DEMO_TEACHER_EMAIL`: the demo teacher
The seed stops with a clear error if either is missing. Everyone else uses `@example.com` addresses (a reserved domain, so no email can ever reach a real person).

## Running it
`pnpm --filter api db:seed` (code in `apps/api/prisma/seed.ts` and `prisma/seed/`). It resets every app table to this demo state in one transaction, so run it whenever the demo data gets messy. Sign-in links (authUserId) and push tokens are kept by email. Run it again on the morning of a demo so "today" and the history are fresh: sessions are created from 10 weeks back up to 13 days ahead.
Names: the demo accounts show as "Demo Student" and "Demo Teacher"; teachers 2 to 6 have fake names. Change them in `prisma/seed/data.ts`.

## D1. Timings, days, rooms (placeholders)
Working days: Monday to Friday. Saturday and Sunday have no classes.

| Period | Time |
|---|---|
| P1 | 09:00 to 09:55 |
| P2 | 10:00 to 10:55 |
| P3 | 11:00 to 11:55 |
| P4 | 12:00 to 12:55 |
| (lunch) | 13:00 to 14:00 |
| P5 | 14:00 to 14:55 |
| P6 | 15:00 to 15:55 |
| P7 | 16:00 to 16:55 |

A lab takes three periods in a row (P5 to P7).
Rooms: `Room 101`, `Room 102`, `Room 103`, `Room 104`, `Lab L1`, `Lab L2`, `Seminar Hall`.

## D2. Students, sections, subjects
- Branch `IT`, semester 7, one class section `IT-7A`, strength 30.
- Two lab batches: `IT-7A-B1` (reg nos ...01 to ...15) and `IT-7A-B2` (...16 to ...30). The demo student is in B1.
- 30 students: the demo student plus 29 fake students with common Indian first and last names, reg nos `9900000001` to `9900000030` (10 digits, `99` prefix marks them as fake), emails `student02@example.com` and so on, phones `+91 90000 000NN`.
- 6 teachers: the demo teacher plus `teacher2@example.com` to `teacher6@example.com`.

| Code | Name | Type | Credits | Teacher | Per week |
|---|---|---|---|---|---|
| DM701 | Theory A | theory | 3 | demo teacher | 3 |
| DM702 | Theory B | theory | 3 | teacher 2 | 3 |
| DM703 | Theory C | theory | 4 | teacher 3 | 4 |
| DM704 | Theory D | theory | 3 | teacher 4 | 3 |
| DM711 | Lab A | lab | 1.5 | demo teacher | 1 lab per batch |
| DM712 | Lab B | lab | 1.5 | teacher 5 | 1 lab per batch |
| DM721 | Seminar | seminar | 1 | teacher 6 | 1 |
| DM731 | Project I | project | 3 | demo teacher | 1 (2 periods) |

Total 20 credits.

### Weekly timetable (IT-7A)
| | P1 | P2 | P3 | P4 | P5 to P7 |
|---|---|---|---|---|---|
| Mon | Theory A (101) | Theory C (102) | Theory B (101) | Theory D (103) | Lab A, B1 (L1) |
| Tue | Theory C (102) | Theory A (101) | Theory D (103) | Theory B (101) | Lab B, B1 (L2) |
| Wed | Theory B (101) | Theory C (102) | Theory D (103) | (free) | Lab A, B2 (L1) |
| Thu | (free) | (free) | Theory A (101) | Theory C (102) | Lab B, B2 (L2) |
| Fri | (free) | (free) | (free) | (free) | P5 Seminar (Seminar Hall), P6 to P7 Project I (104) |

Classes a week: Theory A 3 (Mon, Tue, Thu), Theory B 3 (Mon, Tue, Wed), Theory C 4 (Mon, Tue, Wed, Thu), Theory D 3 (Mon, Tue, Wed). The demo teacher has a class every weekday (Theory A Mon/Tue/Thu, Lab A Mon/Wed, Project I Fri), so "Today's classes" is never empty on a weekday.

## History
- The semester starts on the Monday 10 weeks before the seed date. Every slot from then until yesterday becomes a ClassSession; today's and later slots stay `Scheduled`, so the demo teacher can take attendance live.
- Changes sprinkled in, so every status appears:
  - About 1 `Cancelled` session per subject (no attendance, left out of the total).
  - 2 `Extra` classes (Theory C in week 4, Lab A for B1 in week 7).
  - 1 `Rescheduled` Theory B class (the original marked Rescheduled, a new Held session on another day with `movedFromSessionId`).
  - 1 room change (a Theory D class held in Room 104).
- Attendance (Present / Absent per student per Held or Extra session):
  - 20 fake students mostly green (80 to 95%), 6 amber (66 to 74%), 3 red (50 to 62%), each with a small per-subject wobble.
  - The demo student is set up to show all three zones: Theory A about 85% (green, "Can skip"), Theory B about 70% (amber), Theory C about 60% (red, "not eligible"), everything else green.
- Lab records: for every lab session except each batch's first; about 90% submitted, the demo student missed one.
- Every attendance record written by the seed also writes an AuditLog row with the seed as actor, plus 3 later edits by teachers (to demo the audit trail).

## Marks
- Current semester: Theory A and Lab A `Released`, Theory B `Submitted`, Theory C `Draft`, others not entered yet. Students only see Theory A and Lab A.
- Past semesters 1 to 6: needed for CGPA. The demo student's are fixed to match the worked example in docs/api-and-tests.md (about 900 credit points over 112 credits). Other students get random SGPAs between 6.5 and 9.2. Stored in `SemesterResult`.

## Syllabus
- Each theory subject: 5 modules, 3 to 4 topics each, named `Module 1: Topic 1.1` style placeholders.
- Each lab: 10 experiments (`Experiment 1` to `Experiment 10`).
- Seminar and Project I: a short list of milestones.

## Notifications (demo student)
Class cancelled (Theory D), room change (Theory D), rescheduled (Theory B), low attendance (Theory C crossed below 65%), grade released (Theory A). A matching copy for the demo teacher where it applies.

## Past semesters
Stored in `SemesterResult` (added to the data model on 2026-12-07, see docs/open-decisions.md section C), one row per student per finished semester 1 to 6.
