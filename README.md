# מעקב שעות — Personal Time-Tracking Web App

A Hebrew RTL, mobile-friendly serverless SPA implementing the *Personal Time-Tracking Technical Specification*:
live cloud-synced timer, daily consolidation (upsert), manual entries, weekly/monthly reports,
and client-side Excel / PDF export with correct Hebrew.

**Stack:** React + Vite + Tailwind CSS · Firebase Auth (email/password) · Cloud Firestore (offline persistence) ·
SheetJS (xlsx) · pdfmake with the embedded Rubik font · Firebase Hosting.

---

## 1. Try it right now (demo mode, no setup)

```bash
npm install
npm run dev
```

Open http://localhost:5173. This connects to the real Firebase project configured in `src/firebaseConfig.js`.
To try it without touching real data, run `npm run dev:demo` instead: **demo mode** accepts any email/password
and keeps data only in that browser (localStorage), with no sync between devices.

## 2. Going live on your own Firebase project (one-time, ~15 minutes)

1. **Create a project** at https://console.firebase.google.com (the free Spark plan is enough).
2. **Authentication** → Get started → Sign-in method → enable **Email/Password**.
3. **Authentication → Users → Add user**: create *your* account (email + password). There is no sign-up screen in the app.
4. **Block self-registration:** Authentication → Settings → *User actions* → uncheck **Enable create (sign-up)**.
   (Without this, anyone holding your public API key could create an account through the REST API. They still could not see your data.)
5. **Firestore Database** → Create database → production mode → pick a region close to you (e.g. `europe-west`).
6. **Register a web app:** Project settings → General → *Your apps* → `</>` Web, then choose *Config* and copy the values
   into `src/firebaseConfig.js`. These values are public identifiers, so committing them is fine. To override them per
   machine, use `.env.local` (see `.env.example`).
7. **Connect the CLI and deploy** (the CLI is already a dev dependency):
   ```bash
   npx firebase login
   npm run deploy                  # builds, then deploys hosting + firestore.rules + indexes
   ```
   The site is served at `https://<project-id>.web.app`.
8. **Optional (recommended): lock the database to your account only.** Sign in once, then copy your UID from
   Authentication → Users. In `firestore.rules`, inside `signedIn()`, swap in the commented line and paste your UID. Then run `npx firebase deploy --only firestore:rules`.

> After the first deploy, Firestore needs a minute or two to build the composite index (`firestore.indexes.json`).
> Until it finishes, the Reports screen may show an error. Wait and reload.

On your phone, open the site and use **Add to Home Screen** to get an app-like icon.

### Alternative: host on GitHub Pages instead of Firebase Hosting

The app still uses Firebase for login and data; only the web page is served from GitHub.

1. Do steps 1–6 above, and deploy the database rules once: `npx firebase login`, `npx firebase use --add`, then
   `npx firebase deploy --only firestore` (rules + index).
2. GitHub repo → **Settings → Pages** → *Source*: **GitHub Actions**.
3. The Firebase config is already in `src/firebaseConfig.js`, so there are no GitHub variables to set.
   You can also paste the rules into Firestore → Rules and create the index (`daily_entries`: `user_id` ↑, `work_date` ↑)
   in Firestore → Indexes, without using the CLI.
4. Firebase console → **Authentication → Settings → Authorized domains** → add `londonav2023.github.io`.
5. GitHub → **Actions** → *Deploy to GitHub Pages* → **Run workflow**. It also runs on every push to `main`
   or `claude/zen-pascal-6p582t`.
   The site is then at **https://londonav2023.github.io/time_tracking/**.

## 3. How it works (things worth knowing)

* **First run:** go to **הגדרות (Settings)** and add at least one project and one task type before using the timer.
* **Timer lives in the cloud.** Start on desktop, stop on mobile (or the reverse). Closing the tab doesn't lose time: elapsed
  time = now − the stored start time. Each device's own clock is used, so keep device clocks on automatic time.
* **One row per day × project × task type.** Every Stop / manual entry *adds* seconds to that day's row. Notes are appended,
  skipping duplicates. A session that crosses midnight is split between the two days.
* **Today's list shows HH:MM:SS. Reports and exports show HH:MM**, rounded to the nearest minute. Durations are stored as whole seconds.
* **Editing an entry** (✏️ on the dashboard or in Reports): if you change its date/project/task to a combination that already
  exists, the two rows merge.
* **Archiving** a project or task type hides it from the pickers but keeps all history and reports intact. You can restore it at any time.
* **Offline:** the timer start/stop, manual entries and edits are queued while offline and sync when back online.
* **Weeks run Sunday–Saturday.** "Daily average" = total ÷ days that have any recorded time.
* **Excel export:** RTL sheets with real date cells and numeric `[h]:mm` durations, so `SUM` works. A second sheet sums hours per project.
* **PDF export:** vector PDF with the embedded Rubik font and visual RTL ordering. Long notes wrap correctly.
* Exports are generated entirely in the browser; no data is sent anywhere else.

### Differences from the spec (intentional)

* **Upsert uses atomic `increment` + `arrayUnion` in a batched write** instead of a read-then-write transaction. This gives the same
  no-duplicates and no-lost-updates guarantees, but transactions fail while offline and batches don't. Stopping the timer writes the
  day segment(s) and clears the timer in one atomic batch. A side effect is that a note is skipped if it already appears *anywhere*
  in that day's list, not only when it matches the last note.
* **Security rules were hardened.** The spec's single rule denied reading a not-yet-existing document and allowed changing `user_id`.
  The rules here split by collection, validate the composite key and non-negative integer durations, and are covered by tests.
* Added extras: a project filter in Reports, editing from Reports, "discard timer", and a demo mode.

## 4. Development

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server (demo mode if `.env.local` is empty) |
| `npm test` | Unit tests (date math, midnight split, Hebrew BiDi) |
| `npm run test:rules` | Firestore security-rules tests on the emulator (needs Java) |
| `npm run emulators` + `npm run dev:emulators` | Full app against local Auth + Firestore emulators |
| `npm run deploy` | Build + deploy to Firebase |

Project layout: `src/data/` (Firestore and local demo backends with the same API), `src/lib/` (time math, BiDi, report model, exporters),
`src/components/` (screens), `firestore.rules`, `firestore.indexes.json`, `firebase.json`.

Note: `npm audit` reports advisories for `xlsx@0.18.5` (the last SheetJS version on npm). They concern *parsing* untrusted
spreadsheets. This app only *writes* files, so they don't apply here.

Font: Rubik, © The Rubik Project Authors, SIL Open Font License (`public/fonts/OFL.txt`).
