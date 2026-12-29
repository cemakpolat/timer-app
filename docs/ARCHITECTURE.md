# Architecture

Focus & Fit is a client-heavy React single-page app. Solo timers run entirely in the browser.
Rooms, presence and chat use Firebase (Anonymous Authentication and the Realtime Database).
Three scheduled Cloud Functions clean up and activate rooms. There is no other backend.

```
Browser (React app, Firebase Hosting)
  ├─ localStorage / IndexedDB   settings, progress, uploaded media
  └─ Firebase JS SDK ──────────► Firebase Auth (anonymous)
                                 Realtime Database: users, presence, focusRooms, userRooms
                                        ▲
Cloud Functions (2nd gen, scheduled) ───┘ activate scheduled rooms, clean up rooms and users
```

## Frontend

Built with [Vite](https://vite.dev/) (`vite.config.mjs`); unit tests run on Vitest with jsdom. The entry
point is `index.html` in the project root, which loads `src/index.js`. JSX stays in `.js` files; a
small plugin in `vite.config.mjs` compiles it. Environment variables keep the `REACT_APP_` prefix
and are read through `import.meta.env`.

| Path | Role |
|------|------|
| `src/App.js` | Main component. Holds most state: timer modes, rooms, media, settings, layout. Splitting it up is roadmap 3.2/3.3. |
| `src/components/Header.js` | Header menus and settings dialogs (themes, media, backup, support links). |
| `src/components/header/` | One file per header menu or dialog, composed by `Header.js`: the settings dropdown (`SettingsMenu`) and each of its views, the support, opacity, border-radius and music-library dialogs, the music mini-player, the shared playback hook `useHeaderMusicPlayer`, and shared helpers in `headerShared.js`. |
| `src/components/panels/` | Panels for timer, interval, sequence (`CompositePanel`), routines/workouts, rooms, achievements, media. Some are loaded with `React.lazy`. |
| `src/components/FocusRooms/` | Create-room, room-settings and room-expiration dialogs. |
| `src/hooks/` | State and side effects: `useCountdownClock` (main timer), `useFocusRoom` and `useRoomFlow` (rooms), `usePresence`, media hooks, `useThemeManager`, `useSettings`, `useNotifications`, `useBreakReminders`, completion and achievement tracking. |
| `src/services/` | `firebase/FirebaseService.js` (all Realtime Database access), `RealtimeServiceFactory.js`, media providers, workout/routine/room templates, `shareService`, calendar export. |
| `src/utils/` | Pure helpers: `timerClock.js`, `roomTimerSteps.js`, constants (themes, achievements, sounds). |
| `src/context/` | Modal and toast providers. |

### Timers

The displayed time is derived from the wall clock, not decremented per tick
(`src/utils/timerClock.js`, `src/hooks/useCountdownClock.js`). A running timer stores the moment
it started and recomputes the value about four times a second, so throttled intervals in hidden
tabs can't skip or double count seconds. Countdown, interval, sequence and stopwatch modes share
this clock.

### Rooms

`FirebaseService` reads and writes the database; `useFocusRoom` subscribes to the current room,
its messages and its timer and detaches those listeners when the user leaves.

- A room timer is written once as `{ startedAt, endsAt, duration }`. For multi-step timers every
  client calculates the current step from `startedAt` and the step durations
  (`src/utils/roomTimerSteps.js`), so nobody writes to the room when a step ends.
- Presence: each open app writes `presence/{uid}.lastSeen` every 60 seconds and registers
  `onDisconnect` handlers, so closing the tab or losing the connection removes presence and
  room membership. Hiding the tab does not. The "active now" count is a single number,
  `stats/activeUsers`, maintained by Cloud Functions; clients subscribe to it and cannot list
  `presence`.
- Removing *other* people (inactive members, dead rooms) happens only on the server, in the
  room cleanup function.

`RealtimeServiceFactory` creates the `FirebaseService`. If Firebase can't be initialised (for
example, no config in local development) it can fall back to `MockRealtimeService`, which keeps
data in `localStorage`; the app still loads, but rooms are not shared with anyone.

### Local data

Saved timers, themes, settings, history, streaks, achievements and time-capsule notes live in
`localStorage`. Uploaded audio, images and videos are stored as blobs in IndexedDB
(`src/services/indexeddb.js`). The backup panel exports and imports all `localStorage` keys as
JSON. Nothing here is synced to a server.

## Backend

- **Authentication:** `signInAnonymously` on first use; there are no accounts.
- **Database:** Firebase Realtime Database. Data model and rules: [FIREBASE.md](FIREBASE.md).
- **Cloud Functions:** `functions/index.js` with the decision logic in
  `functions/lib/roomCleanup.js` (tested with `node --test`). See
  [functions/README.md](../functions/README.md).
- **Hosting:** Firebase Hosting serves `build/` with a single-page rewrite (`firebase.json`).

## Infrastructure and delivery

Terraform (`infrastructure/`) manages APIs, the Firebase web app, Workload Identity Federation
and the CI service account; its state is in GCS. GitHub Actions tests, builds and deploys.
See [INFRASTRUCTURE.md](INFRASTRUCTURE.md) and [CICD.md](CICD.md).
