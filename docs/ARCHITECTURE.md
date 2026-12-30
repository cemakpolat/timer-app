# Architecture

Focus & Fit is a client-heavy React single-page app. Solo timers run entirely in the browser.
Rooms, presence and chat use Firebase (Anonymous Authentication and the Realtime Database).
Five Cloud Functions activate and clean up rooms and keep the "active now" count. There is no
other backend.

```mermaid
flowchart LR
  subgraph Browser["Browser (React app served by Firebase Hosting)"]
    UI[React UI]
    LS[(localStorage<br/>settings, progress)]
    IDB[(IndexedDB<br/>uploaded media)]
    UI --- LS
    UI --- IDB
  end
  UI -- "Firebase JS SDK" --> Auth[Firebase Auth<br/>anonymous]
  UI -- "realtime listeners" --> RTDB[(Realtime Database<br/>users, presence, focusRooms,<br/>roomMessages, userRooms, stats)]
  CF[Cloud Functions 2nd gen<br/>3 scheduled + 2 RTDB triggers] -- "Admin SDK" --> RTDB
  Sched[Cloud Scheduler] --> CF
```

## Frontend

Built with [Vite](https://vite.dev/) (`vite.config.mjs`); unit tests run on Vitest with jsdom.
The entry point is `index.html` in the project root, which loads `src/index.js`. JSX stays in
`.js` files; a small plugin in `vite.config.mjs` compiles it. Environment variables keep the
`REACT_APP_` prefix and are read through `import.meta.env`.

`src/App.js` (about 180 lines) only wires feature controllers to the layout. Each feature owns
its state in a controller hook under `src/features/`:

| Path | Role |
|------|------|
| `src/App.js` | Creates the feature controllers and passes them to the layout. |
| `src/features/timer/` | `useTimerController` (all timer modes on one clock), the active timer card, celebration overlay, saved timer library, sharing, scenes and screen-reader announcements. |
| `src/features/rooms/` | `useRoomsController` (create, join, leave, room timer, ambient auto-start), the rooms section and the room template picker. |
| `src/features/media/` | `useMediaController` and `useBackgroundMedia`: background images, videos, slide sets and their transitions. |
| `src/features/settings/` | `useAppSettings`, persistence, break reminders, the theme and weather editors and cache clearing. |
| `src/features/progress/` | `useProgressTracking`: history, streaks, achievements and time-capsule notes. |
| `src/components/layout/` | `AppShell` (backgrounds, scrims, weather), `AppHeader`, `MainPanel`, `NavigationTabs`, overlays and bottom layers. |
| `src/components/header/` | One file per header menu or dialog: the settings dropdown and its views, music library, support, opacity and border-radius dialogs, the music mini-player and the shared playback hook `useHeaderMusicPlayer`. |
| `src/components/panels/` | Timer, interval, sequence (`CompositePanel`), routines/workouts, rooms, achievements and media panels. Some are loaded with `React.lazy`. |
| `src/components/FocusRooms/` | Create-room, room-settings and room-expiration dialogs. |
| `src/components/ui/`, `src/styles/ff-*.css` | Shared UI primitives (`Modal`, icons) and the design-system stylesheets. |
| `src/design/` | Design system: a JSON-Schema-described design spec (colours, fonts, density, button style, labels, visible tabs) applied as CSS variables. |
| `src/hooks/` | Cross-feature hooks: `useCountdownClock`, `useFocusRoom`, `useRoomFlow`, `usePresence`, `useDialogFocus`, `useThemeManager`, `useSettings`, `useNotifications`, media library hooks. |
| `src/services/` | `firebase/FirebaseService.js` (all Realtime Database access), `RealtimeServiceFactory.js`, the mock service, media providers, templates, sharing and calendar export. |
| `src/utils/` | Pure helpers: `timerClock.js`, `roomTimerSteps.js`, `colorContrast.js`, constants (themes, achievements, sounds). |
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

```mermaid
sequenceDiagram
  participant O as Owner's browser
  participant DB as Realtime Database
  participant G as Guest's browser
  O->>DB: create focusRooms/{id}, userRooms/{owner}
  O-->>G: share ?joinRoom={id} link
  G->>DB: add participants/{guest}, userRooms/{guest}
  O->>DB: timer = {startedAt, endsAt, duration}
  DB-->>O: room update
  DB-->>G: room update
  Note over O,G: each browser computes remaining time and<br/>the current step from startedAt locally
  G->>DB: roomMessages/{id}/{msg}
  DB-->>O: new message
```

- A room timer is written once as `{ startedAt, endsAt, duration }`. For multi-step timers every
  client calculates the current step from `startedAt` and the step durations
  (`src/utils/roomTimerSteps.js`), so nobody writes to the room when a step ends.
- Only the owner may change room settings and the timer; members may only add or remove
  themselves and post chat messages. Chat lives in `roomMessages/{roomId}`, readable only by
  members.
- Presence: each open app writes `presence/{uid}.lastSeen` every 60 seconds and registers
  `onDisconnect` handlers, so closing the tab or losing the connection removes presence and
  room membership. Hiding the tab does not. The "active now" count is a single number,
  `stats/activeUsers`, maintained by Cloud Functions; clients subscribe to it and cannot list
  `presence`.
- Removing *other* people (inactive members, dead rooms) happens only on the server, in the
  room cleanup function.

`RealtimeServiceFactory` creates the `FirebaseService`. If Firebase can't be initialised (for
example, no config in local development) it falls back to `MockRealtimeService`, which keeps
data in `localStorage`; the app still loads, but rooms are not shared with anyone.

### Design system

`src/design/` holds one design spec (`designSchema.js`): colours, fonts, density, control shape,
shadows, ambience, which tabs and header actions are shown, and every piece of UI copy.
`designEngine.js` validates patches against the schema, keeps text readable
(`src/utils/colorContrast.js`) and turns the spec into CSS variables and `data-*` attributes;
`DesignContext.js` stores it in `localStorage` (`designSpec`). `designApi.js` exposes
`window.focusFit.design` (`getDesign`, `applyDesign`, presets and the JSON Schema), so devtools
or an LLM tool call can restyle the app at runtime; invalid fields are rejected and reported.
In the standard header, World Clocks is always visible and Settings is the last button,
even when other actions move into More. The Settings button opens and closes the panel.
App Features and Send Feedback live in Settings.

### Local data

Saved timers, themes, settings, history, streaks, achievements and time-capsule notes live in
`localStorage`. Uploaded audio, images and videos are stored as blobs in IndexedDB
(`src/services/indexeddb.js`). The backup panel exports and imports all `localStorage` keys as
JSON. Nothing here is synced to a server.

## Backend

- **Authentication:** `signInAnonymously` on first use; there are no accounts.
- **Database:** Firebase Realtime Database. Data model and rules: [FIREBASE.md](FIREBASE.md).
- **Cloud Functions:** `functions/index.js` with the decision logic in
  `functions/lib/roomCleanup.js` and `functions/lib/activeUsers.js` (tested with `node --test`):
  `activateScheduledRooms` and `scheduledRoomCleanup` (every 15 minutes),
  `scheduledUserCleanup` (every 6 hours), and `onPresenceCreated` / `onPresenceDeleted`
  (keep `stats/activeUsers`). See [functions/README.md](../functions/README.md).
- **Hosting:** Firebase Hosting serves `build/` with a single-page rewrite (`firebase.json`).

## Testing

| Layer | Tool | Where |
|-------|------|-------|
| Unit and component | Vitest, React Testing Library | `src/__tests__/`, `src/**/*.test.js` |
| Database rules | `@firebase/rules-unit-testing` on the RTDB emulator | `rules-tests/` |
| Cloud Functions | `node --test` | `functions/` |
| End-to-end, accessibility | Playwright + axe on a production build wired to the Auth and RTDB emulators | `e2e/` |

## Infrastructure and delivery

Terraform (`infrastructure/`) manages APIs, the Firebase web app, Workload Identity Federation,
the CI and Functions service accounts and their roles; its state is in GCS. GitHub Actions
tests, applies Terraform, builds and deploys. See [INFRASTRUCTURE.md](INFRASTRUCTURE.md) and
[CICD.md](CICD.md).
