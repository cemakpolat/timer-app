# Focus & Fit

Send a link, then focus or train together on the same timer. No signup.

Focus & Fit is a browser timer app. You can use it alone (countdown, interval, stopwatch,
multi-step sequences) or open a **focus room** and share its link: everyone who joins sees the
same timer. The app is a React single-page app backed by Firebase.

Live: <https://timerapp-2997d.web.app>

## Features

**Timers**
- Countdown, interval (work/rest rounds), stopwatch and multi-step sequences
- Built-in workout and routine templates, plus your own saved timers
- Timers are calculated from the clock, so they stay correct in background tabs
- Share a countdown or interval setup as a link
- Browser notifications and optional break reminders

**Focus rooms**
- Create a room and share its `?joinRoom=` link; everyone in the room sees the same timer
- Multi-step room timers: every member derives the current step from the start time
- Phase ambience: each step of a routine can set its own scene colours, built-in backdrop
  image or video and sound (or silence), so every member gets the same deep-work / coffee /
  break atmosphere. Sounds crossfade between steps, and each member can switch off
  "Follow room ambience" on their own device
- Member list with presence, and a text chat per room
- Schedule a room for later (activated by a Cloud Function, checked every 15 minutes) and
  export it to a calendar (`.ics` or Google Calendar)
- Limits: one active room per user, 100 active rooms in total

**Personalisation**
- Themes (built-in and custom), timer display styles
- Background images, videos and image/video slide sets with transitions
- Built-in ambient sounds and music, and your own uploaded audio, images and videos
- Weather effects and world clocks

**AI assistant (optional)**
- Chat with an assistant that can operate the app: start timers and routines, create and join
  rooms, change the theme, weather, background, music and design
- It can also create themes, scenes, routines and ambience presets, saved as validated data
- Works with your own OpenAI, Anthropic, DeepSeek or Qwen API key (Settings > AI Assistant)
- Voice input with on-device Whisper (whisper.cpp in WebAssembly). Falls back to the OpenAI
  Whisper API or the browser's speech recognition. See [docs/ASSISTANT.md](docs/ASSISTANT.md)

**Mobile & offline**
- Labelled, touch-friendly section tabs stay reachable while scrolling; settings, menus and
  dialogs open as scrollable bottom sheets on phones. The Settings close button stays
  visible while you scroll, including in submenus
- Install as an app using your browser's Install option (Android/desktop), or Safari's
  Share > Add to Home Screen (iPhone/iPad)
- After an initial online visit, the app shell, solo timers, routines and locally saved
  settings work offline. Live rooms require a connection; built-in/remote audio, photos and
  videos are not downloaded for offline use
- Installation and offline support require HTTPS (or localhost). Service workers are enabled
  in production builds only; updates apply after all open app windows/tabs close, not mid-timer

**Progress (stored in your browser only)**
- Completion history, streaks, achievements, a daily challenge and "time capsule" notes
- Export and import of all locally stored settings as a JSON file

## Tech stack

- **Frontend:** React 19, built with [Vite](https://vite.dev/); unit tests with Vitest and
  React Testing Library
- **Realtime backend:** Firebase Anonymous Authentication and Firebase Realtime Database
- **Server jobs:** five Cloud Functions (2nd gen, Node.js 22) in [`functions/`](functions/):
  three scheduled cleanup/activation jobs and two Realtime Database triggers for the
  "active now" count
- **Hosting:** Firebase Hosting
- **Infrastructure:** Terraform in [`infrastructure/`](infrastructure/), state in a GCS bucket
- **CI/CD:** GitHub Actions ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml))
- **Local storage:** `localStorage` for settings and progress, IndexedDB for uploaded media

## Local development

Requires Node.js 22 (the version CI uses) and npm.

```bash
git clone https://github.com/cemakpolat/timer-app.git
cd timer-app
npm ci
cp .env.example .env.local   # fill in your Firebase web app config
npm start                    # Vite dev server on http://localhost:3000
```

Without Firebase values the solo timers still work, but rooms are not shared with anyone.
The variables are listed in [`.env.example`](.env.example): the `REACT_APP_FIREBASE_*` web
app config, optional `REACT_APP_SUPPORT_*` payment links for the support menu, and
`REACT_APP_ROOM_REMOVAL_DELAY_SEC`.

Checks (CI runs the same ones before every deployment):

```bash
npm run lint                        # ESLint on src/
npm test                            # Vitest, single run (npm run test:watch for watch mode)
npm ci --prefix functions
npm test --prefix functions         # Cloud Functions tests (node --test)
npm run test:rules                  # database rules tests (Firebase emulator, needs Java 21)
npm run test:e2e                    # Playwright end-to-end and accessibility tests (Firebase emulators, needs Java 21)
npm run build                       # production build in build/ (npm run preview serves it)
```

The end-to-end test (`e2e/`, Playwright) builds the app, serves it with `vite preview` and points
it at the Realtime Database and Auth emulators (`firebase.e2e.json`, demo project
`demo-timerapp`, the real `infrastructure/database-rules.json`), so no cloud project is used.
The specs cover the timer modes, routines, settings, the header menus, focus rooms (two browser
contexts as two anonymous users create, join, chat, run a timer to the end and leave),
keyboard-only use, reduced motion and axe checks. Run `npx playwright install chromium` once first. `E2E_DEV_SERVER=1` uses
the Vite dev server instead of a build; the app reads `REACT_APP_USE_FIREBASE_EMULATOR=true`
(plus optional `REACT_APP_FIREBASE_DATABASE_EMULATOR_HOST` / `REACT_APP_FIREBASE_AUTH_EMULATOR_HOST`)
to connect to emulators.

## Accessibility

The main flow (start, pause, resume and reset a timer; create, share, join, start, finish and
leave a focus room) works with the keyboard and a screen reader:

- All controls are reachable with Tab/Shift+Tab and operable with Enter/Space. Focus is shown
  with a high-contrast `:focus-visible` outline. Icon-only buttons have accessible names, and
  form fields have labels.
- Dialogs (create room, room settings, room expiration, edit timer, settings menu, celebration,
  app features, feedback, world clocks, support, theme opacity/border radius/editor, scene
  customization, music library and image/video uploads) use `role="dialog"`. Focus moves into them when they open and stays inside. Escape closes them,
  except the room expiration dialog, which needs a choice. Focus returns to the opener when they
  close. This is handled by `src/hooks/useDialogFocus.js`.
- A polite live region (`src/components/LiveRegion.js`) announces timer start, pause, resume,
  stop and finish, the remaining time once per minute, and room participant changes. Toasts use
  `role="status"`.
- Secondary screens follow the same patterns: section switchers in the music library, media
  uploads and background images panel are ARIA tabs (arrow keys, Home/End;
  `src/components/shared/tabs.js`), image and video pickers are toggle buttons with
  `aria-pressed`, on/off controls are `role="switch"`, the music position bar is a keyboard
  slider (`src/components/header/MusicSeekBar.js`), and track, queue, slide set and achievement
  lists use list semantics. The achievements panel takes focus when opened from the header,
  closes with Escape or its close button, and returns focus to the opener.
- The page has one `h1`, a `main` landmark, labelled navigation, and `lang` on `<html>`.
- With *reduce motion* turned on in the OS or browser, CSS animations, transitions and smooth
  scrolling are off. The confetti is not rendered, and the weather canvas draws a still frame
  (`src/hooks/usePrefersReducedMotion.js`).
- Text meets WCAG AA contrast (4.5:1) in every built-in theme
  (`src/__tests__/themeContrast.test.js`). Dimmed secondary text (`getTextOpacity`) is raised
  just enough to stay readable on the theme's background and cards, text on accent and timer
  colours is black or white (`getContrastColor`), and a custom theme whose text colour is too
  faint falls back to black or white (`src/utils/colorContrast.js`). Background photos and videos
  get a scrim, and scene backgrounds get one when the theme's text would be hard to read on them.

`npm run test:e2e` also runs the accessibility checks:

- `e2e/a11y.spec.js` runs axe (WCAG 2 A/AA) on the home page, a running timer, the room list,
  the create room dialog and a room, and repeats the home page, running timer and room checks
  in several light and mid-tone themes. It also covers the header dialogs, achievements and
  statistics (including the time capsule form), the settings menu and each sub-view (themes,
  sound, scenes, timer visualization, data & backup, break reminders), the theme opacity,
  border radius and theme editor dialogs, scene customization, the music library (both tabs),
  background images, slide sets, background videos and the image/video uploads dialogs.
- `e2e/keyboard.spec.js` completes the timer and room flows with the keyboard only, and opens,
  navigates and closes the music library and the achievements panel, checking that focus returns
  to the opener.
- `e2e/reduced-motion.spec.js` checks that no animations run and no confetti appears.

Known limitations:

- Contrast over background photos and videos depends on the image; the scrim makes text
  readable on typical photos but is not measured. Text drawn in an accent colour (rather than on
  it) is not adjusted.
- The axe checks run on the default (empty) state: uploaded tracks, images, videos and slide
  sets were reviewed in the markup but are not checked by axe.
- The interval, workout and composite timer builders have not been audited yet. The clear cache
  and delete theme dialogs follow the dialog pattern but are not reachable from the UI, so they
  are not covered by e2e checks.

## Project structure

```
src/
  App.js               wires the feature controllers to the layout
  features/            timer, rooms, media, settings, progress, assistant (controller hooks + views)
  components/          layout shell, header menus, panels, room dialogs, ui primitives, effects
  design/              design system: schema, engine, provider, window.focusFit.design API
  hooks/               timer clock, rooms, presence, media, settings
  services/            Firebase service, media providers, templates, sharing
  styles/              design-system stylesheets (ff-*.css)
  utils/               timer clock maths, room step helpers, colour contrast, constants
functions/             Cloud Functions (logic in lib/roomCleanup.js and lib/activeUsers.js)
rules-tests/           Realtime Database rules tests
e2e/                   Playwright end-to-end and accessibility tests
infrastructure/        Terraform and Realtime Database rules (database-rules.json)
index.html             Vite entry page (loads src/index.js)
public/                static files, built-in sounds, images and videos
docs/                  architecture, Firebase, CI/CD, infrastructure, roadmap, media licences
```

## Deployment

Pushes to `main` run lint and tests, then Terraform, the build and a Firebase deploy of the
database rules, Cloud Functions and hosting. GitHub Actions signs in to Google Cloud with
Workload Identity Federation, so no service account keys or Firebase tokens are stored.
All infrastructure changes, including IAM and the Terraform state bucket (created by CI on the
first run), go through this pipeline; nothing has to be set up by hand. Pull requests to `main` or `develop` run the checks, a Terraform plan and the build, but don't
deploy. See [docs/CICD.md](docs/CICD.md) and [infrastructure/README.md](infrastructure/README.md).

## Privacy and security

- **No accounts.** On first use the app signs you in to Firebase anonymously. Your anonymous
  user ID is tied to this browser; clearing site data gives you a new one.
- **Stored in Firebase Realtime Database** (only once you use online features):
  - a profile with a display name (default `User` + part of your ID, or the name you enter),
    creation time and, when you join a room, an avatar URL
  - a presence entry with your last-seen time, updated about once a minute while the app is open
  - rooms you create or join: name, settings, timer and member list with display names
  - chat messages, readable only by the room's current members
  - which room you are currently in
- **Stored only in your browser:** saved timers, themes, settings, history, streaks,
  achievements and notes (`localStorage`), and uploaded audio, images and videos (IndexedDB).
  None of this is sent to a server.
- **Cleanup** (Cloud Functions in [`functions/`](functions/)):
  - every 15 minutes: members not seen for 5 minutes are removed from rooms, and rooms that
    are empty, inactive, finished or incomplete are deleted together with their chat
  - every 6 hours: profiles created more than 24 hours ago and presence entries not updated
    for 24 hours are deleted
- **Third parties:** remote media sources you add (for example GitHub) are fetched directly
  by your browser. If you turn on the AI assistant, your messages and a short app-state
  summary go directly to the provider you chose, using your own API key. The key is kept
  only in this browser and is never included in backups. Room avatars are drawn locally from your anonymous user ID. There is no analytics or tracking code.
- **Access control** is enforced by Firebase Realtime Database rules; see
  [`infrastructure/database-rules.json`](infrastructure/database-rules.json). Room links act as
  invitations, so only share them with people you want in the room. The app adds no
  encryption of its own, and chat messages are not end-to-end encrypted.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the app is put together
- [docs/FIREBASE.md](docs/FIREBASE.md): authentication, data model, rules, Cloud Functions
- [docs/CICD.md](docs/CICD.md): the GitHub Actions pipeline
- [docs/INFRASTRUCTURE.md](docs/INFRASTRUCTURE.md) and [infrastructure/README.md](infrastructure/README.md): GCP and Terraform
- [functions/README.md](functions/README.md) and [functions/CLOUD_FUNCTIONS_CONFIG.md](functions/CLOUD_FUNCTIONS_CONFIG.md): Cloud Functions
- [docs/ASSISTANT.md](docs/ASSISTANT.md): AI assistant, providers, tools, voice input
- [docs/ROADMAP.md](docs/ROADMAP.md): project plan and open tasks
- [docs/MEDIA_LICENSES.md](docs/MEDIA_LICENSES.md): sources and licences of built-in media
- [docs/article/medium-article.md](docs/article/medium-article.md): project write-up (goal, architecture, lessons learned) with diagrams and screenshots

## Licence

No licence file has been added to the repository yet. Built-in media have their own licences;
see [docs/MEDIA_LICENSES.md](docs/MEDIA_LICENSES.md).
