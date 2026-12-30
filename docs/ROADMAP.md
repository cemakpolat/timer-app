# Focus & Fit: Project Plan and Task List

Last updated: 30 December 2026

## Goal

The app should do one thing reliably: **send a link, then focus or train together on the same timer, with no signup.** The timer and rooms must be fixed before any new feature is added.

## Current status

- **Live version:** `main` on <https://timerapp-2997d.web.app>. Every push to `main` is deployed by CI (last full deploy of rules, all five Cloud Functions and hosting: 30 December 2026).
- **Branches:** `develop` is merged into `main`; changes go through `develop`.
- **Quality:** lint is clean and 1,280 unit, 43 database-rules, 21 Cloud Functions and 87 end-to-end/accessibility tests pass. All of them run in CI and block deployment.
- **Infrastructure:** Terraform state is in GCS and every infrastructure change, including IAM, is applied by CI.
- **Phases 1 to 3:** done, except the owner-only steps below (1.4, 1.16, 1.18, 1.19, 2.7, 2.9).
- **Not verified:** whether the scheduled Cloud Functions run without errors, because that needs Google Cloud console access.

Work through the phases in order, on branches from `develop`. Tick a task once its "Done when" is true.

> **Note:** the GitHub repository is public. The security fixes 1.12 to 1.15 are live; 1.16 (App Check, API key restriction) still needs the owner.

## Phase 1: Make it trustworthy

Finished when a group can complete a session in background tabs without wrong times, lost members or ghost updates.

### Timer

- [x] **1.1 Fix double counting in background tabs.** In `src/App.js`, 60 real seconds in a hidden tab can count as 120. Store the end time (or the start time for the stopwatch) and calculate the remaining time from the clock.
  - Done when a hidden-tab test counts 60 seconds as 60 seconds.
- [x] **1.2 Cover pause, resume, intervals and sequences.** They share the same countdown.
  - Done when each has a test that includes time in a hidden tab.

### Rooms

- [x] **1.3 Really disconnect when someone leaves a room.** `FirebaseService.js` passes the wrong value to `off()` in six places, so listeners stay active. Call the function that `onValue` returns instead.
  - Done when a test shows no updates after leaving.
- [ ] **1.4 Retest issue #95.** Task 1.3 probably fixes it.
  - Done when two browsers confirm that a user who left is unaffected by a restarted session, and the issue is closed.
- [x] **1.5 Keep people present when they switch tabs.** `usePresence.js` deletes presence as soon as the tab is hidden. Remove that, and use Firebase `onDisconnect` for real departures.
  - Done when a member can work in another tab for 20 minutes and stay in the room.
- [x] **1.6 Clean up dead rooms.** `functions/index.js` treats a room without a creation date as brand new, so it is never deleted.
  - Done when such rooms are removed and the one now in production is gone.
- [x] **1.7 Stop dead rooms from being created.** Clients can write `completed` to a room that was already deleted.
  - Done when that write is rejected or skipped.
- [x] **1.8 Count only real rooms toward the 100-room limit.**
  - Done when completed and incomplete entries are ignored.
- [x] **1.9 Release members who are removed as inactive.** Their `userRooms` entry can stay behind and block them from joining another room.
  - Done when a removed member can join a new room.
- [x] **1.10 Move the creator's cleanup of inactive members to the server.** The database rules reject the current browser version.
  - Done when only the Cloud Function removes other people.
- [x] **1.11 Let one source advance multi-step room timers.** Every member's browser currently tries to start the next step. Calculate the step from the start time instead.
  - Done when several browsers stay on the same step without extra writes.

### Security

- [x] **1.12 Restrict who can change a room.** Any anonymous user can currently edit or delete every room. Do this after 1.7, 1.10 and 1.11, which remove writes by other members.
  - Done when only the owner can change room settings and the timer.
- [x] **1.13 Restrict members and messages.**
  - Done when people can only add or remove themselves, and only post messages under their own ID with a length limit.
- [x] **1.14 Make chat private.** Rooms and chat are readable without login. Move messages out of the room record.
  - Done when only members can read a room's messages.
- [x] **1.15 Test the database rules** with the Firebase emulator.
  - Done when tests cover owner, member, stranger and logged-out access.
- [ ] **1.16 Limit abuse.** Turn on Firebase App Check and restrict the web API key to the app's domains.
  - Done when requests from other sites fail.
  - Partly done: the client turns on App Check when `REACT_APP_RECAPTCHA_SITE_KEY` is set. Registering the site key, enforcing App Check and restricting the API key are manual steps in [FIREBASE.md](FIREBASE.md#app-check-and-api-key-restrictions-abuse-protection).

### Delivery

- [x] **1.17 Run tests and lint before every deployment.** Fix the lint error in `Header.test.js` first.
  - Done when a failing test blocks deployment.
- [ ] **1.18 Protect `main`.**
  - Done when changes need a pull request with passing checks.
- [ ] **1.19 Verify production.** Check that the five Cloud Functions run on schedule (or on presence changes) without errors.
  - Done when the last successful run of each is confirmed.
  - Status: all five deployed successfully on 30 December 2026; check their logs in the Google Cloud console.

## Phase 2: Clean up

Finished when the repository holds only code that is used, and deployments are much smaller than today's 292 MB.

- [x] **2.1 Delete unused source files.** 34 of 128 files (about 4,500 lines) are not loaded by the app, including older copies of the timer panels. Keep `setupTests.js`, which the tests need.
  - Done when the files and the tests that only cover them are gone, and the build and remaining tests pass.
- [x] **2.2 Remove the unused `threejs` package.**
  - Done when the app builds without it.
- [x] **2.3 Stop tracking generated files.** 5,668 of 5,925 tracked files are `functions/node_modules` or Terraform binaries. Also remove the saved test output and `functions-artifact.zip`, together with the Terraform resource that uploads the zip.
  - Done when `.gitignore` covers them and CI still deploys.
- [x] **2.4 Move Terraform state to a storage bucket.** The copy in git dates from November 2025.
  - Done when CI reads and writes the shared state.
  - Status: CI created `gs://timerapp-2997d-tfstate` and migrated the last committed state into it (52 resources).
- [x] **2.5 Remove leftover infrastructure.** Terraform still creates a Pub/Sub topic and scheduler for the old cleanup function.
  - Done when only used resources remain.
- [x] **2.6 Reduce CI permissions.** The deployment account can change project permissions.
  - Done when it has only the roles a deployment needs.
  - Status: revised. Since nobody applies Terraform by hand, CI keeps the admin roles Terraform needs (`ci_terraform_roles` in `infrastructure/iam-and-sa.tf`) and only `compute.admin` was dropped. The Functions run as their own least-privilege account. Protecting `main` (1.18) is what limits who can use these roles.
- [ ] **2.7 Replace the long-lived Firebase deploy token.** CI already signs in to Google Cloud without a stored key.
  - Done when Firebase deployments use that sign-in and the token is revoked.
  - Status: Code done (Workload Identity); revoke the old token and delete the `FIREBASE_DEPLOY_TOKEN` secret.
- [x] **2.8 Shrink or drop large media.** The sunset video is 48 MB, and several sounds are uncompressed WAV files.
  - Done when no video exceeds 5 MB and no sound exceeds 3 MB.
- [ ] **2.9 Record media licences.**
  - Done when every sound, image and video has a source and licence, and anything unclear is removed.
  - Status: `docs/MEDIA_LICENSES.md` lists every file; files with unknown licence await the owner's decision.
- [x] **2.10 Update the functions' dependencies.** `npm audit` reports 4 critical and 8 high issues there.
  - Done when none remain.
- [x] **2.11 Correct the documentation.** The README overstates security and privacy, and several reports are outdated.
  - Done when the README matches the app and old reports are gone.

## Phase 3: Restructure

Finished when timer, rooms and media can each be changed and tested separately.

- [x] **3.1 Move from Create React App to Vite.** The old tooling is abandoned and probably causes many of the app's 6 critical audit issues.
  - Done when build, tests and deployment work on Vite, and `react-scripts` is gone.
- [x] **3.2 Extract the timer from `App.js`.** Start here, because Phase 1 will already have given it tests.
  - Done when one timer module serves all modes.
- [x] **3.3 Extract rooms, then media, then settings.** `App.js` has 4,204 lines and 60 `useState` calls.
  - Done when `App.js` only does layout and wiring, in about 300 lines.
- [x] **3.4 Split `Header.js`.** It has 3,625 lines.
  - Done when each menu or dialog has its own file.
- [x] **3.5 Remove duplicate definitions.** Default timers and similar data exist in more than one place.
  - Done when each has one source.
- [x] **3.6 Reduce presence traffic.** Every client downloads the full presence list every 30 seconds.
  - Done when clients read a single count maintained by the server.
- [x] **3.7 Add an end-to-end test for the main flow.**
  - Done when CI tests create, join, start, finish and leave with two browsers.
- [x] **3.8 Check accessibility.**
  - Done when the main flow works with keyboard and screen reader, and reduced motion is respected.

## Phase 4: Validate the product

Finished when usage data shows what people do and whether they return.

- [ ] **4.1 Add privacy-friendly analytics.**
  - Done when rooms created, joined and completed, plus return visits, are visible.
- [ ] **4.2 Add error reporting.**
  - Done when production errors trigger a notification.
- [ ] **4.3 Simplify the first screen** to "Start a timer" and "Start a room".
  - Done when a new user can start either without help.
- [ ] **4.4 Make joining by link effortless.**
  - Done when a guest gets from link to running timer in two taps on a phone.
- [ ] **4.5 Fix the domain and link preview.** `focusandfit.com` doesn't resolve, and `og-image.png` is missing.
  - Done when a shared link shows the right title and image.
  - Status: `og-image.png` (1200×630) and app icons added. Still needs the domain decision, then an absolute `og:image` URL.
- [ ] **4.6 Publish a short privacy notice.**
  - Done when it explains the anonymous ID, chat, analytics and how long data is kept.
- [ ] **4.7 Try it with 5 to 10 real groups,** both focus and workout.
  - Done when their problems and return visits are written down.
- [ ] **4.8 Decide the main audience** from that evidence.
  - Done when this file names it.

## Phase 5: Grow only what gets used

Choose from these after Phase 4. They are candidates, not commitments.

- [ ] **5.1 Workout room templates** (issues #64 and #65), built on the existing rooms.
- [ ] **5.2 Recurring rooms** for groups that meet regularly.
- [ ] **5.3 On-time scheduled rooms.** Activation currently runs only every 15 minutes.
- [ ] **5.4 Optional accounts** to keep history across devices.
- [ ] **5.5 Offline support and reliable phone notifications.**

## Not now

No new themes, visual effects, transitions, media sources or achievements until Phase 4 is finished.

## Open decisions

- [ ] **Git history:** the repository is about 370 MB. Rewriting history would shrink it, but everyone would have to clone it again.
- [ ] **Domain:** register `focusandfit.com`, or choose another name?
- [ ] **Built-in media:** keep all sounds and videos, or only a small licensed set?

## Start here

1. 1.1 and 1.2: timer
2. 1.3 and 1.4: leaving rooms
3. 1.17: tests in CI
4. 1.5 to 1.11: presence and room cleanup
5. 1.12 to 1.16: security
6. 1.18 and 1.19: protect `main` and verify production
