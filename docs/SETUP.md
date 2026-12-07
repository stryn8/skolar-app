# Setting up Claude Code for Skolar (local terminal + Android Studio emulator)

Do the parts in order. Parts A and B are one-time. Tick each box as you go.

## Part A. Your computer
1. [ ] Install Node.js 24 (24.3 or later). Expo SDK 58 needs Node 22.13+ or 24.3+; odd versions (23, 25) are not supported. Check: `node -v`.
2. [ ] Turn on pnpm: `corepack enable` then `pnpm -v`.
3. [ ] Install Git and sign in to GitHub (`gh auth login` if you use the GitHub CLI).
4. [ ] Install Android Studio. In Device Manager create a Pixel emulator with a **Google Play** system image (needed for Google sign-in and push). Set `ANDROID_HOME` as the Expo Android Studio guide says. Start the emulator once to check it boots.
5. [ ] Install Claude Code:
   - macOS / Linux / WSL: `curl -fsSL https://claude.ai/install.sh | bash`
   - Windows PowerShell: `irm https://claude.ai/install.ps1 | iex`
   - Check: `claude --version`

## Part B. Accounts and keys (collect the values into apps/api/.env and apps/mobile/.env later)
1. [ ] **Supabase**: create a new project (region close to India, e.g. Mumbai). Note the project ref, the publishable and secret keys, and the transaction pooler (6543) and session pooler (5432) connection strings.
2. [ ] **Google Cloud**: create a project, set up the OAuth consent screen, then create OAuth client IDs:
   - Web client ID: goes into Supabase Google provider and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
   - Android client ID: package `com.skolar.app` plus the SHA-1 of your debug keystore. Get the SHA-1 after the first Android build: `cd apps/mobile/android && ./gradlew signingReport`. Add a second Android client for the release SHA-1 later.
3. [ ] **Supabase Auth settings** (dashboard):
   - Authentication > Providers > Google: turn on, paste the Web client ID first, then the Android client ID (comma separated), plus the Web client secret. If sign-in fails with a nonce error, turn on "Skip nonce check" (Supabase allows this for native clients that cannot pass a nonce).
   - Authentication > Emails > SMTP: custom SMTP with Resend (host `smtp.resend.com`, port 465, user `resend`, password = your Resend API key, sender from your Resend domain).
   - Email templates for sign-in codes: put `{{ .Token }}` in both **Magic Link** (people who already signed in once) and **Confirm signup** (first sign-in ever), so both emails carry the 6-digit code. Example body: `<p>Your Skolar sign-in code is <strong>{{ .Token }}</strong>. It expires in 10 minutes.</p>`
   - Authentication > Providers > Email: Email OTP length 6, Email OTP expiration 600 seconds.
   - After the first migration creates the allow-list function: Authentication > Hooks > Before User Created, hook type Postgres, schema `public`, function `hook_before_user_created`. (Created by migration `auth_allow_list_hook`; check it with `pnpm --filter api db:check-hook`.)
4. [ ] **Resend**: create an API key. Until you verify a domain, codes reach only your own Resend account email (fine for the first demo account).
5. [ ] **Expo account**: sign up at expo.dev; the app gets a projectId (needed for push tokens).
6. [ ] **Firebase** (push): create a Firebase project with Android app `com.skolar.app`, download `google-services.json` into apps/mobile, and upload an FCM V1 service-account key to Expo (`eas credentials` or expo.dev > Credentials). Keep the key file out of git.
7. [ ] **Render** (later, for the demo): create a free web service for apps/api when the API is ready.

## Part C. The repository
1. [ ] Create an empty GitHub repo (for example `skolar-app`) and clone it.
2. [ ] Unzip the starter pack into the repo root so you have: `CLAUDE.md`, `.claude/rules/`, `.claude/settings.json`, `.mcp.json`, `.env.example`, `.gitignore`, `docs/`, `legacy-assets/`.
3. [ ] Commit: `git add -A && git commit -m "Add Claude Code context pack"` and push.

## Part D. Claude Code
1. [ ] In a terminal: `cd skolar-app`, then `export SUPABASE_PROJECT_REF=<your project ref>` (PowerShell: `$env:SUPABASE_PROJECT_REF="<ref>"`). The `.mcp.json` reads it.
2. [ ] Run `claude` and sign in with your Claude account.
3. [ ] Approve the two project MCP servers when asked (supabase, resend).
4. [ ] Run `/mcp`, pick **supabase**, choose Authenticate, sign in, pick the org that holds the project. Do the same for **resend**.
5. [ ] Optional: `/plugin install render@claude-plugins-official` when you reach deployment.
6. [ ] Run `/context all` and check that CLAUDE.md is listed. The `.claude/rules/` files load when Claude touches files in apps/mobile or apps/api.
7. [ ] Keep your personal notes (your Gmail addresses for the demo accounts, local URLs) in a `CLAUDE.local.md` file; it is git-ignored.

## Part E. First prompts, one per session (use `/clear` between them)
1. "Read CLAUDE.md and every file in docs/. Then, in plan mode, propose the workspace scaffold and the build order. List anything from docs/open-decisions.md section D that blocks step 1 and ask me." (Press Shift+Tab to switch to plan mode.)
2. "Scaffold the pnpm workspace (apps/mobile with Expo SDK 58, apps/api, packages/shared) and the scripts listed in CLAUDE.md. Implement the calculators in packages/shared with Vitest tests for every worked example in docs/api-and-tests.md. Run the tests."
3. "Write the Prisma 7 schema from docs/open-decisions.md section C, with migrations that enable RLS and add the Before User Created allow-list function. Then a seed script with dummy data. Ask me for the seed details first."
4. "Build the API: Supabase token middleware with jose, /me, the backup code endpoints, and the session and attendance endpoints, with tests for T6, T7, T8, T13, T14, T15."
5. "Build the mobile shell: splash and login from docs/legacy-port-spec.md, Google sign-in with Supabase, backup code flow. Run it on the emulator."
6. "Port the student dashboard from docs/legacy-port-spec.md, fed by /attendance/summary."
7. "Teacher side: today's classes, full timetable, cancel / reschedule / extra class / room change, attendance list with gestures, offline outbox and sync."
8. "Lab submissions tab, syllabus, grades with rings and SGPA/CGPA, notifications."
9. "Deploy the API to Render and write a demo checklist."

## Part F. After step 2 (once `pnpm typecheck` works)
Add a Stop hook so Claude cannot finish a turn with type errors. Put this in `.claude/settings.json` next to the permissions block:
```json
"hooks": {
  "Stop": [
    { "hooks": [ { "type": "command", "command": "pnpm typecheck 1>&2 || exit 2" } ] }
  ]
}
```

## Keeping context in sync
- The repo's `docs/` folder is what Claude Code reads locally. The claude.ai Project "Skolar - Academic App" holds the same docs for chats.
- When a decision changes, update `docs/` (ask Claude to do it) and the matching section of CLAUDE.md, then copy the change to the Project.
- This chat cannot be moved into Claude Code; everything it decided is in `docs/` and CLAUDE.md.
