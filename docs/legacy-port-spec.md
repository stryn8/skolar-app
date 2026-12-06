# Port spec: screens copied from the old app (github.com/stryn8/Skolar)

Copy the look, not the code. The old app is bare React Native 0.79 with React Navigation, react-native-animatable, react-native-snackbar and react-native-circular-progress-indicator. Rebuild each screen in Expo Router with the rules in `.claude/rules/mobile.md`. Assets are already in `legacy-assets/`.

Screens to port: 1) boot splash, 2) login, 3) student dashboard. The old intro screen ("All Your STATS Right Here", floating blocks, ENTER) is dropped: the app opens on the login screen after the splash.

## Shared design tokens (from old `src/data/variables.js` and `fonts.js`)
| Token | Value |
|---|---|
| background | #0A0A0A |
| surface / borders | #1B1A1D |
| primary (green) | #22B455 |
| warn (red zone) | #BF0000 |
| amber zone (new, not in the old app) | #F59E0B |
| text | #FFFFFF |
| muted icon tint | #797D81 |
| page padding | 16 |
| fonts | s Lexend-Light, m Lexend-Regular, md Lexend-Medium, l Lexend-Bold, xl Lexend-ExtraBold |

## 1. Boot splash
Old: react-native-bootsplash, background #0a0a0a, logo 250 x 250 (green "Skolar" wordmark from `SkolarSplash.svg`), hidden with a fade once the auth store was hydrated.
New:
- `expo-splash-screen` config plugin: `backgroundColor: "#0A0A0A"`, `image: "./assets/splash/skolar-wordmark-1024.png"`, `imageWidth: 250`.
- Keep it on screen until fonts are loaded and the Supabase session is restored, then hide.
- Status bar dark background, light content.
- App icon: the old launcher icon is a green "S" on #0A0A0A, but only a 192 px version exists (`legacy-assets/launcher/`). A 1024 px source is needed (see open decisions).

## 2. Login screen
Old layout (keep it): full-screen #0A0A0A, content centred. A card 85% wide, padding 20, border 2 px #1B1A1D, radius 12. Labels Lexend-Medium 14 white, 15 px above each input. Inputs: border 2 px #1B1A1D, radius 8, padding 10, font 16, white text, green cursor. Primary button: #22B455, radius 8, vertical padding 12, label white Lexend-Medium 16, uppercase. "OR" divider: two 1 px #CCCCCC lines with "OR" in #888888 between them, 20 px vertical margin. Google button: white background, Google "G" icon (`legacy-assets/icons/google.png`, 24 px), elevation 3. Header above the card: "Skolar" wordmark in green (old RegNo screen); use the wordmark image instead of the Futura font.

New behaviour:
- Step A (default): the card shows a full-width white "Continue with Google" button (Google icon 24 px plus text in Lexend-Medium, dark text, radius 8, elevation 3). This is the main action. The old round icon-only button is widened because Google is now the main way in.
- Under the "OR" divider: a text link "Use registration number instead" (students) and "Teacher? Use email code" (teachers).
- Step B (reg-no backup): label "Enter your registration number", numeric keyboard, max length 10, green "SEND CODE" button. After submit, always show the same neutral message: "If this number is registered, a 6-digit code was sent to the email on file (r*****@gmail.com)". Mask the email; show nothing that confirms existence when the number is unknown.
- Step C: 6-digit code input with green "VERIFY" button, a "Resend code" link with a 60-second wait, and "Back".
- Errors and success use the in-app toast (dark #1B1A1D, Lexend-Medium), replacing the old Snackbar.
- Unregistered Google account: toast "This Google account is not registered with Skolar. Use the account your college gave the admin, or sign in with your registration number."
- After sign-in, the role decides the home screen: student dashboard or teacher today screen.

## 3. Student dashboard (old Home screen)
Keep this structure:
1. Header row: left "Hello" (Lexend-Regular 16, white) above the first name (Lexend-Regular 25, green, -7 px top margin); right a 38 px round profile photo that opens Profile.
2. Dashboard card: border 2 px #1B1A1D, radius 16, 32 px top margin, two halves side by side.
   - Left: "Dashboard" (Lexend-Regular 22), then rows with label in Lexend-Light white and value in green: Name, Registration No, Branch, Total Attendance (attended white "/" total green).
   - Right: ring, radius about screen height / 12.5, stroke 6, track opacity 0.1, centre value with 2 decimals and "%", animates from 0 over about 1.5 s.
3. "Subjects" heading (Lexend-Regular 22, 16 px left and top margin).
4. Horizontal subject chips: selected chip filled green with no border, others transparent with 1 px #1B1A1D border; radius 12, padding 12 vertical, 24 horizontal, 6 px gap, Lexend-Regular white.
5. Subject cards (one per selected chip, as in the old app): height about screen height / 7, border 2 px #1B1A1D, radius 16, 16 px top margin. Left: subject name (Lexend-Regular 20), "Total Attendance : A/T", and either "Can skip : N classes" (N in green) or "Need to attend : N classes" (N in red). Right: ring radius about screen height / 18, stroke 5.
6. Floating bottom tab bar: absolute, centred, height 55, radius 10, background #1B1A1D, no labels, 6% from the bottom; icons tinted green when active and #797D81 otherwise (`legacy-assets/icons/home.png`, `grade.png`). Widen it to fit the new tabs (Home, Timetable, Grades, Syllabus, Profile).

Changes from the old dashboard:
- Three zone colours (green, amber, red) instead of two; zone thresholds from packages/shared.
- "Bunkable" becomes "Can skip"; "Need to Attend" stays as "Need to attend".
- The overall ring is labelled "Overall" and is informational only; eligibility is per subject (Clause 7). Each subject card shows its own zone.
- Ring animation duration is fixed (about 1.2 s), not random.
- Name, reg no, branch and photo come from `GET /me`; nothing hard-coded (the old app hard-coded the owner's name and a Pinterest image).
- Add: tapping a subject card opens the subject detail with the session-by-session list (the report promises that every percentage traces back to its classes), plus pull to refresh.

## Assets in legacy-assets/
- `splash/SkolarSplash.svg` (source wordmark), `splash/skolar-wordmark-1024.png` (transparent, for the splash), `splash/skolar-icon-1024-dark.png` (wordmark on dark, fallback only), `splash/logo-1x.png` to `logo-4x.png` (old bootsplash sizes).
- `icons/`: home, grade, attendance, back, google (PNG).
- `launcher/`: old Android launcher icons (192 px max).
- `fonts/`: Lexend (SIL Open Font License). The old Futura and Vaticanus fonts were not copied (licence unclear, not needed).
