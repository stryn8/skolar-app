# Demo checklist (phase 9b)

Run this top to bottom before the pitch or the viva, and once more on the day. Every step says what you should see with the seed data. If a number is different, run `pnpm --filter api db:seed` and start again.

## The day before
- [ ] `pnpm typecheck`, `pnpm lint` and `pnpm test` all pass.
- [ ] `pnpm --filter api db:seed` has run (it can run more than once). It prints the masked demo emails at the end.
- [ ] The API is reachable: the Render URL `/health` returns `{"ok":true}`, or the local API is running (`pnpm --filter api dev`).
- [ ] `apps/mobile/.env` has `EXPO_PUBLIC_API_URL` set to the API you will use (Render URL, or `http://10.0.2.2:3001` for the local API). Restart Metro after changing it.
- [ ] The Pixel_9 emulator has the development build installed (`pnpm --filter mobile android`).
- [ ] The admin dashboard runs: `pnpm --filter admin dev`, open http://localhost:3002. `API_URL` in `apps/admin/.env.local` points at the same API as the phone.
- [ ] Demo sign-ins work: the demo student and the demo teacher (Google), and the demo admin (email code). The emails live in `apps/api/.env` only.

## 15 minutes before
- [ ] Open the Render URL `/health` once to wake the free server (it sleeps after 15 minutes idle and takes about a minute to wake).
- [ ] Start Metro (`pnpm --filter mobile exec expo start`, not with `CI=1`) and open the app on the emulator.
- [ ] Sign in to the admin dashboard in the browser.
- [ ] Turn off other apps' notifications on the laptop.

## Walkthrough

### 1. Sign-in
- [ ] Splash shows the green Skolar wordmark, then the sign-in card.
- [ ] Continue with Google as the demo student opens the student home.
- [ ] Backup: "Use registration number instead", reg no `9900000001`. The code arrives by email; a wrong code shows "That code is wrong or has expired."
- [ ] An email that is not in the college list is refused (toast), and no screen says whether it exists.

### 2. Student
- [ ] Home: overall ring 78.95% (135 of 171). Subject cards with green, amber and red rings.
- [ ] Theory B is amber with the condonation note. Theory C is red (25 of 41) with "Need to attend 23 classes".
- [ ] A green subject shows "Can skip" with a number.
- [ ] Open a subject: month calendar of classes (green present, red absent, outline cancelled or moved). Tap a date to see its classes.
- [ ] Lab A shows the lab-record status and the extra class.
- [ ] Timetable tab: the week strip, the day's classes, changed classes marked.
- [ ] Syllabus tab: modules and topics for theory, experiments for labs.
- [ ] Grades tab: rings by grade points for Theory A and Lab A only (released). SGPA and CGPA, with the percentage. Theory B is not shown (sent, not released).
- [ ] Bell: the in-app list of class changes, low attendance and released grades. (Push to the phone is not set up yet.)
- [ ] Offline: turn on airplane mode, pull to refresh on home. The figures stay, with "Offline. Showing the attendance saved at ...". Turn airplane mode off.

### 3. Teacher
- [ ] Sign out, sign in as the demo teacher. Today's classes show for the weekday.
- [ ] Timetable: the whole week, P1 to P7, own classes outlined green, free slots shown.
- [ ] Open a class, then the attendance sheet: everyone starts green. Double tap a student = absent (double tap again to undo). The counter updates ("Present 29 of 30") and the undo toast shows.
- [ ] Single tap = peek card (attendance so far with zone colour, last five classes, lab record). Hold = student info.
- [ ] Lab class (not the first lab): the Submissions tab, same gestures, double tap = not submitted.
- [ ] Offline marking: airplane mode on, mark a class, save. "Pending sync" shows. Airplane mode off: it syncs and the badge goes.
- [ ] Class changes from the class card: cancel, move to another day and period, extra class, room change. The sheet names any class already in that slot. The student side shows the change after a refresh.
- [ ] Profile > Enter marks: subjects with where their marks stand. Open Project I, tap a student, type the parts; the total and grade show as you type. Save. (Send for release only works once every student has marks.)

### 4. Admin dashboard (browser)
- [ ] Overview: student, teacher, subject and class counts; marks waiting for release (Theory B, Lab B); students below 75% and below 65%; attendance by subject; recent class changes.
- [ ] Marks to release: grade spread per subject, Release marks, confirm. The subject leaves the list.
- [ ] Back on the student phone: Grades now shows the released subject and the SGPA changes.
- [ ] Students: filter "Below 75%" and "Below 65%", search by name or reg no. Emails are masked.
- [ ] Teachers and Subjects lists.

## After the demo
- [ ] `pnpm --filter api db:seed` to put the data back (released marks and test attendance are reset).
