# Firebase

Project: `timerapp-2997d`. The app uses Firebase **Anonymous Authentication**, the **Realtime
Database**, **Hosting** and scheduled **Cloud Functions** (2nd gen). It does not use Firestore,
Cloud Storage or Cloud Messaging from the client.

## Authentication

On first use `FirebaseService.initialize` calls `signInAnonymously`. The anonymous user ID (uid)
identifies the browser in the database. There are no accounts, passwords or e-mail addresses;
clearing site data gives the browser a new uid. Anonymous sign-in must be enabled in the
Firebase console (Authentication → Sign-in method).

## Data model

All realtime data is in the default Realtime Database instance. Code that reads and writes it:
`src/services/firebase/FirebaseService.js`.

| Path | Contents | Written by |
|------|----------|-----------|
| `users/{uid}` | `displayName`, `createdAt`, optional `avatarUrl` (a DiceBear URL) | the user |
| `presence/{uid}` | `lastSeen` timestamp, refreshed every 60 s while the app is open; removed by `onDisconnect` | the user |
| `focusRooms/{roomId}` | name, settings, `createdBy`, `createdAt`, `status`/`scheduledFor`, `timer` (`startedAt`, `endsAt`, `duration`), optional multi-step `compositeTimer`, `participants/{uid}` (`displayName`, `avatarUrl`, `joinedAt`) | room owner and members; cleanup function |
| chat messages | per room: `userId`, `text`, `timestamp` | room members |
| `userRooms/{uid}` | the room the user is currently in (one at a time) | the user; cleanup function |

Where chat messages are stored and who may read or write each path is defined in the rules
file, not here (see below).

## Security rules

The rules live in [`infrastructure/database-rules.json`](../infrastructure/database-rules.json)
and are deployed by CI with `firebase deploy --only database` (`firebase.json` points to the
file). They are the only access control: every signed-in anonymous user can reach the database
directly, so anything the rules allow, any visitor can do. Read the rules file for the current
behaviour; open work on tightening and testing them is tracked in
[ROADMAP.md](ROADMAP.md) (tasks 1.12 to 1.16).

Deploy rules manually (as a project member):

```bash
firebase deploy --only database --project timerapp-2997d
```

## Cloud Functions

Source: [`functions/index.js`](../functions/index.js), logic in
[`functions/lib/roomCleanup.js`](../functions/lib/roomCleanup.js). All three use
`onSchedule` from `firebase-functions/v2`; the Firebase CLI creates their Cloud Scheduler jobs.

| Function | Default schedule | What it does |
|----------|------------------|--------------|
| `activateScheduledRooms` | every 15 minutes | Sets scheduled rooms to active once `scheduledFor` has passed |
| `scheduledRoomCleanup` | every 15 minutes | Deletes incomplete ("dead") rooms; removes members not seen for 5 minutes and clears their `userRooms` entry; deletes rooms that are empty past their grace period (default 2 minutes) or whose members were all inactive for 2 minutes; clears `userRooms` entries for missing rooms |
| `scheduledUserCleanup` | every 6 hours | Deletes `users` entries created more than 24 hours ago and `presence` entries not updated for 24 hours |

Schedules and thresholds can be changed with environment variables; see
[functions/CLOUD_FUNCTIONS_CONFIG.md](../functions/CLOUD_FUNCTIONS_CONFIG.md).

Run the tests:

```bash
npm ci --prefix functions
npm test --prefix functions
```

## Client configuration

The web app reads its Firebase config from `REACT_APP_FIREBASE_*` environment variables at
build time (`src/config/firebase.config.js`). Locally, copy `.env.example` to `.env.local` and
fill in the values from the Firebase console (Project settings → Your apps). In CI they come
from Terraform outputs; see [CICD.md](CICD.md). The web API key is not a secret, but it should
be restricted to the app's domains (roadmap 1.16).

## Hosting

`firebase.json` serves `build/` with a rewrite of all paths to `index.html`, long-lived caching
for hashed static assets and a one-hour cache for `index.html`. Live site:
<https://timerapp-2997d.web.app>.
