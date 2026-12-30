# Building Focus & Fit: Shared Timers and an AI Assistant That Takes Action

*How a Firebase app keeps groups on the same clock without signup and lets you start timers,
build routines, and create focus rooms from a chat prompt.*

![Focus & Fit opens on the Focus Rooms tab](images/01-home.png)

---

## The idea

Most focus and workout timers are personal. The moment you want to do a Pomodoro block with a
study group, run an interval class for friends on a call, or sit in a quiet "work together"
session with colleagues, you end up screen-sharing a timer or counting down out loud.

**Focus & Fit** starts with a simple idea: **send a link and focus or train together on
the same timer, with no signup.** Open the app, create a room, and share the URL.
Everyone in the room sees the same countdown, exercise, and chat, on any device.

The optional **AI assistant** gives you another way to set up a session. Instead of opening
several menus, ask for a timer, a routine, or a room in your own words. The assistant uses
the same app actions as the buttons, so you can switch between chat and manual controls.
For solo sessions, the countdown, intervals, sequences, and stopwatch all work without AI;
your saved timers, routines, and session history stay in your browser.

Try it at **<https://timerapp-2997d.web.app>**. The code is on GitHub:
**[cemakpolat/timer-app](https://github.com/cemakpolat/timer-app)**.

---

## The AI assistant: from prompt to action

Ask it to “switch to Ocean and start a 25-minute focus timer.” The assistant changes the
theme and starts the countdown, and the chat shows both actions. You can type the request
or dictate it and review the transcript before sending.

![Assistant chat showing the user's request, successful theme and timer actions, and the running focus countdown](images/15-ai-assistant.png)

*The model response is simulated for this screenshot; the app really applies the theme
and starts the countdown.*

A few other prompts to try:

- “Save a routine with two 25-minute work blocks and a five-minute break between them.”
- “Create a 50-minute study room and give me the invite link.”
- “Make it rainy, lower the ambient volume, and play a track from my playlist.”

What makes this agentic is the feedback loop: the model can look up available options,
choose an app tool, and use its result to decide what to do next. The browser runs the
tools with validated inputs; the model can't edit the app's code. Each request is capped
at 12 model calls, and you can turn off content creation separately from app controls.

To try it, enable the assistant in **Settings → AI Assistant**, choose OpenAI, Anthropic,
DeepSeek, or Qwen, and add your own API key. Then select the robot icon to open the chat.
The key is saved in the browser and excluded from backups. The model provider receives
your messages, a short app-state summary, and tool results, and bills usage to your account.
See the [assistant documentation](../ASSISTANT.md) for setup and the full tool list.

---

## What you can do with it

### Solo timers

The *Timer* tab offers four modes on one clock:

- **Countdown:** tap a 5-, 15-, 25- or 45-minute preset, enter a custom duration, or load a
  saved timer.
- **Interval:** work/rest rounds, for HIIT or Pomodoro-style cycles.
- **Sequence (composite):** chain named steps ("Warm-up 5 min, Plank 45 s, Rest 15 s, ...").
- **Stopwatch.**

![A countdown running](images/02-countdown-running.png)

![An interval timer running: round 1 of 8](images/03-interval-running.png)

The *Routines* tab ships with 11 workout templates (HIIT, yoga, stretching, ...) that you can
start directly or copy and edit.

![Routine templates](images/04-routines-templates.png)

### Focus rooms

The *Focus Rooms* tab is the social part. Create a room from scratch or from one of eight
templates (Pomodoro Sprint, Deep Work Session, Study Group, Code Jam, Fitness Class, ...), give
it a name and share the link.

![Creating a focus room](images/05-create-room.png)

Everyone who opens the link joins as an anonymous user, picks a display name and sees the
room's timer and chat. Only the room's owner can start the timer or change settings; members can
chat and leave whenever they like.

![Owner's view: a running room with two members and chat](images/06-room-two-members.png)

![The guest sees the same timer](images/07-room-guest-view.png)

### Make it yours

Themes (from *Midnight* and *Ocean* to *Tokyo Neon* and *Van Gogh, Starry Night*), 30 ambient
sounds, a music library, background images, videos, slide shows and animated weather scenes.
All built-in themes meet WCAG AA text contrast, and a custom theme whose text would be
unreadable is corrected automatically.

![Settings and themes](images/08-settings-themes.png)

![Scenes and backgrounds](images/09-scenes.png)

Completed sessions feed a local history with streaks, statistics and achievements.

![Achievements and statistics](images/10-achievements-stats.png)

### A layout for phones

On a phone, the tabs for **Focus Rooms**, **Timer** and **Routines** sit at the bottom by
default, within thumb reach even when you scroll. The music mini-player docks just above
them when both are visible. Joining from a phone uses the same room link and shared clock as
joining from a laptop.

<p>
  <img src="images/11-mobile-home.png" alt="Focus Rooms on a phone with the three main tabs along the bottom" width="45%" />
  <img src="images/12-mobile-room.png" alt="A shared focus room on a phone showing the active timer and chat" width="45%" />
</p>

Settings opens as a bottom sheet. The controls scroll independently, so the **×** in the
upper-right corner stays visible, even in submenus such as Themes. You don't have to scroll
back up or find a sliver of background to tap.

<p>
  <img src="images/13-mobile-timer.png" alt="Mobile countdown timer with 5, 15, 25 and 45 minute presets" width="45%" />
  <img src="images/14-mobile-settings.png" alt="Mobile Themes sheet with the close button visible at the upper right" width="45%" />
</p>

---

## System architecture: what runs where

The design goal was **no server of our own to run**. Firebase Hosting serves the static React
app. Solo timers run locally, while rooms use Anonymous Authentication and the Realtime
Database to share state across browsers. Five small Cloud Functions activate scheduled rooms,
clean up, and count presence. If enabled, the assistant calls your chosen AI provider
directly from the browser, outside the Firebase path.

![System architecture: Firebase Hosting serves the browser app, browser storage keeps solo data local, Firebase Auth and Realtime Database support rooms, and the optional assistant connects directly to an AI provider](diagrams/system-overview.png)

| Layer | Technology | Responsibility |
|-------|-----------|----------------|
| UI | React 19, Vite | Timers, rooms, settings, media, progress |
| Local data | `localStorage`, IndexedDB | Saved timers, themes, history; uploaded audio, images, videos |
| Identity | Firebase Anonymous Auth | A stable anonymous ID per browser, no accounts |
| Realtime | Firebase Realtime Database | Rooms, membership, presence, chat, "active now" count |
| Server jobs | Cloud Functions 2nd gen (Node.js 22) | Activate scheduled rooms, clean up, count active users |
| Hosting | Firebase Hosting | Serves the static build |
| Optional assistant | OpenAI, Anthropic, DeepSeek or Qwen | Model responses and tool selection; the browser runs the tools |
| Infrastructure | Terraform, state in GCS | APIs, Firebase web app, service accounts, IAM, Workload Identity |
| Delivery | GitHub Actions | Test, apply Terraform, build, deploy |

## Software architecture: one set of actions, two ways to use it

`App.js` wires feature controllers to the React layout. A tap in the UI and an assistant
tool call can reach the same timer or room actions. The controllers own feature state, clock
helpers calculate time, and the service layer handles communication with Firebase.

![Software architecture: App.js wires the UI and assistant; both use the feature controllers, which delegate to clock helpers, local persistence, and the realtime service through room hooks](diagrams/software-architecture.png)

```
src/
  features/
    timer/      useTimerController: every timer mode on one clock
    rooms/      useRoomsController: create, join, leave, room timer
    media/      useMediaController: backgrounds, videos, slide sets
    settings/   useAppSettings: persistence, break reminders, theme editor
    progress/   useProgressTracking: history, streaks, achievements
    assistant/  provider adapters, tool registry, bounded agent loop
  components/   layout shell, header menus, panels, dialogs, ui primitives
  design/       design system (schema, engine, provider, runtime API)
  services/     FirebaseService (all database access), media providers, templates
  utils/        timer clock maths, room step helpers, colour contrast
```

This was not always the case. The project started as a 4,200-line `App.js` with 60
`useState` calls and a 3,600-line header. Splitting it into feature controllers *after* the
behaviour was pinned down by tests was the single most useful refactor.

A small **design system** sits underneath. One JSON-Schema-described spec holds colours,
fonts, density, button style, which tabs are visible and every piece of UI copy. It is applied
as CSS variables, and the same schema is exposed at `window.focusFit.design`, so devtools, or
an LLM tool call, can restyle the app live with validated patches.

---

## Problem 1: a timer that tells the truth

The first version decremented a counter in `setInterval`. Browsers throttle timers in
background tabs, and a careless effect could register two intervals. In one test, 60 real seconds
in a hidden tab counted as 120.

The fix is to **never count; always derive.** A running timer stores *when it started*. Every
250 ms the UI recomputes:

```js
remaining = duration - (Date.now() - startedAt) / 1000
```

Throttled ticks then just mean fewer repaints, never a wrong time. Countdown, intervals,
sequences and the stopwatch all share this clock (`src/utils/timerClock.js`,
`src/hooks/useCountdownClock.js`), and each mode has a test that includes time spent in a
hidden tab.

## Problem 2: many browsers, one timer

The same principle makes rooms simple. When the owner presses start, the app writes **one**
object to the room:

```js
timer: { startedAt, endsAt, duration }   // plus the step list for sequences
```

![Room timer synchronisation](diagrams/room-sync.png)

Every member's browser computes the remaining time *and the current step of a multi-step
sequence* locally from `startedAt` (`src/utils/roomTimerSteps.js`). The earlier design had
every member try to "advance" the room to the next step, which caused races and ghost
updates. Now nobody writes anything when a step ends, and all clients agree as long as their
clocks are roughly right.

## Problem 3: who is still here?

Presence is harder than it looks.

- Each open app writes `presence/{uid}.lastSeen` once a minute and registers Firebase
  `onDisconnect` handlers. Closing the tab or losing the network removes presence and room
  membership, handled by Firebase's servers rather than the browser.
- *Hiding* a tab does **not** count as leaving. (An early version deleted presence on
  `visibilitychange`, so switching to your editor kicked you out of your own focus session.)
- Removing *other* people (members who silently vanished, rooms that are empty, finished or
  abandoned) happens only on the server, in a scheduled Cloud Function. No client is allowed
  to delete someone else.
- The "N people focusing now" badge used to download the whole presence list every 30
  seconds. Now two RTDB-triggered functions keep a single integer, `stats/activeUsers`, and
  clients subscribe to that one number.

| Function | Trigger | Job |
|----------|---------|-----|
| `activateScheduledRooms` | every 15 min | Open rooms whose scheduled time has come |
| `scheduledRoomCleanup` | every 15 min | Remove inactive members; delete dead rooms and their chat; recount active users |
| `scheduledUserCleanup` | every 6 h | Delete day-old anonymous profiles and stale presence |
| `onPresenceCreated` / `onPresenceDeleted` | RTDB write | Keep `stats/activeUsers` up to date |

## Problem 4: security without accounts

"No signup" doesn't mean "anyone can write anything". Every visitor is an anonymous Firebase
user with a stable ID, and the Realtime Database rules enforce:

- only the room's owner (`createdBy`) may change its settings or timer;
- members may only add or remove **themselves**;
- chat lives in its own node, `roomMessages/{roomId}`, readable only by current members, with
  messages posted under the author's own ID and a length limit;
- `stats` is written only by functions;
- presence can't be listed by clients.

![Data model](diagrams/data-model.png)

The rules are covered by 43 tests against the Firebase emulator (owner, member, stranger and
logged-out access). A room link works as an invitation, so share it only with people you want in
the room.

---

## Testing: four layers, all blocking

| Layer | Tool | Count |
|-------|------|-------|
| Unit and component | Vitest + React Testing Library | 1,280 |
| Database rules | `@firebase/rules-unit-testing` on the RTDB emulator | 43 |
| Cloud Functions logic | `node --test` | 21 |
| End-to-end and accessibility | Playwright + axe, production build on the Auth and RTDB emulators | 87 |

The end-to-end suite opens **two browser contexts**, which means two anonymous users. One
creates a room and the other joins through the shared link. They chat, run a short timer to
the end and leave, and the suite checks that the guest is unaffected afterwards. Other specs
complete the main flows with the keyboard only, check that nothing animates under
`prefers-reduced-motion`, and run axe (WCAG 2 A/AA) over every dialog and in several themes.

No cloud project is touched: `firebase emulators:exec` starts Auth and the Realtime Database
locally with the real rules file, and the app is built with emulator settings.

---

## Infrastructure and delivery: nothing done by hand

The rule for this project was that **every cloud change goes through CI.** There is no
"run this once as owner" step.

![CI/CD pipeline](diagrams/cicd.png)

- **No stored keys.** GitHub Actions signs in to Google Cloud with **Workload Identity
  Federation**, limited to this repository. The Firebase CLI uses the same short-lived
  credentials, so there is no long-lived Firebase token.
- **Terraform state bootstraps itself.** On the very first run the pipeline creates the
  versioned state bucket, seeds it with the last state file that used to live in git, and
  migrates. From then on the step is a no-op.
- **Terraform owns IAM too**, including the bindings the Firebase CLI would otherwise try to
  create during the first Functions deploy (Pub/Sub token creator, Eventarc receiver, Cloud
  Run invoker) and fail. The functions run as their own least-privilege service account.
- **Order matters:** tests and e2e gate infrastructure, infrastructure gates the build, which
  reads the Firebase web config from Terraform outputs, and the build gates the deploy of
  database rules, functions and hosting. Pull requests run everything up to and including a
  Terraform *plan*, but don't deploy.

The cost is that CI holds powerful roles, because something has to apply IAM. The answer is
branch protection on `main`: only reviewed, green changes reach the pipeline that holds those
roles.

---

## Running it yourself

```bash
git clone https://github.com/cemakpolat/timer-app.git
cd timer-app
npm ci
npm start            # http://localhost:3000
```

Without Firebase configuration the app falls back to a local mock service: solo timers work,
and rooms work in your own browser but aren't shared. To use real rooms, copy
`.env.example` to `.env.local` and fill in your Firebase web config.

```bash
npm run lint && npm test           # lint + unit tests
npm run test:rules                 # database rules (needs Java 21)
npm run test:e2e                   # Playwright on the emulators (needs Java 21)
```

To deploy your own copy: fork the repository, point `infrastructure/terraform.tfvars` at your
project, set up Workload Identity for your fork (see `infrastructure/README.md`) and push to
`main`.

---

## Lessons learned

1. **Derive, don't count.** Any time value you can compute from a timestamp shouldn't be
   accumulated tick by tick, locally or across clients.
2. **Write once, compute everywhere.** One `startedAt` beats N clients racing to update shared
   state.
3. **Clients clean up only themselves.** Anything that removes *other* users belongs on the
   server.
4. **Rules are code.** Test them like code, against the emulator, with every role you have.
5. **Pin behaviour before refactoring.** The 4,000-line component became readable only after
   the tests made it safe to move things.
6. **Make infrastructure boring.** If a human has to run something once, it will eventually be
   run wrong. Let the pipeline create even its own state bucket.

## What's next

The roadmap is now about *validating the product* rather than adding features: App Check and
an API key restriction against abuse, monitoring and alerting for the functions, and finding
out which features people actually use before building more.

If you try it with your study group or workout crew, I'd love to hear how it goes.

---

*Focus & Fit is open source: [github.com/cemakpolat/timer-app](https://github.com/cemakpolat/timer-app).
Diagram sources are in `docs/article/diagrams/*.mmd`; screenshots are regenerated with `scripts/article/screenshots.spec.mjs`.*
