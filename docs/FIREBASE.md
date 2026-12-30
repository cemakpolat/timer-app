# Firebase

Project: `timerapp-2997d`. The app uses Firebase **Anonymous Authentication**, the **Realtime
Database**, **Hosting** and **Cloud Functions** (2nd gen, scheduled and database-triggered). It does not use Firestore,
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
| `users/{uid}` | `displayName`, `createdAt`, legacy `avatarUrl`/`avatarSession` (no longer written; removed when the user leaves a room) | the user |
| `presence/{uid}` | `lastSeen` timestamp, refreshed every 60 s while the app is open; removed by `onDisconnect` | the user |
| `stats/activeUsers` | number of active users (presence entries seen in the last 5 minutes); the "people focusing right now" count. Clients subscribe to this single number instead of reading `presence` | Cloud Functions only |
| `focusRooms/{roomId}` | name, settings, `createdBy`, `createdAt`, `status`/`scheduledFor`, `timer` (`startedAt`, `endsAt`, `duration`, optional `composite`/`startStep`), optional multi-step `compositeTimer`, `participants/{uid}` (`displayName`, `joinedAt`) | room owner (settings, timer); each member (own participant entry); cleanup function |
| `roomMessages/{roomId}/{msgId}` | chat: `userId`, `text`, `timestamp` | room members; cleanup function |
| `userRooms/{uid}` | the room the user is currently in (one at a time) | the user; cleanup function |

Who may read or write each path is defined in the rules file (see below).

## Security rules

The rules live in [`infrastructure/database-rules.json`](../infrastructure/database-rules.json)
and are deployed by CI with `firebase deploy --only database` (`firebase.json` points to the
file). They are the only access control: every signed-in anonymous user can reach the database
directly, so anything the rules allow, any visitor can do. Summary:

| Path | Read | Write |
|------|------|-------|
| `users/$uid` | signed-in users | own uid only (validated fields) |
| `presence/$uid` | signed-in users, one entry at a time (the whole `presence` list is not readable) | own uid only (`lastSeen` number, not in the future) |
| `stats` | signed-in users | nobody (Cloud Functions only) |
| `userRooms/$uid` | own uid only | own uid only (room id string) |
| `focusRooms/$roomId` | signed-in users | create: `createdBy == auth.uid`; delete and every settings/timer field: owner only. `id`, `createdBy`, `createdAt` are immutable; unknown fields are rejected |
| `focusRooms/$roomId/participants/$uid` | signed-in users | self only (join/leave); shape `{joinedAt, displayName, avatarUrl?}`. Nobody can remove someone else — the Cloud Function does that |
| `roomMessages/$roomId` | room members only | members add messages under their own `userId`, `text` 1–500 chars, `timestamp` ≤ now+60s; no edits or deletes; the owner may delete the whole chat with the room |
| `timers/$uid`, `notifications/$uid` | own uid only | own uid only |

Cloud Functions use the Admin SDK and bypass these rules.

The rules are tested against the Realtime Database emulator
([`rules-tests/database.rules.test.js`](../rules-tests/database.rules.test.js), owner / member /
stranger / logged-out cases). Requires Java 21+:

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@21   # brew install openjdk@21
export PATH=$JAVA_HOME/bin:$PATH
npm run test:rules
```

Deploy rules manually (as a project member):

```bash
firebase deploy --only database --project timerapp-2997d
```

## Cloud Functions

Source: [`functions/index.js`](../functions/index.js), logic in
[`functions/lib/roomCleanup.js`](../functions/lib/roomCleanup.js) and
[`functions/lib/activeUsers.js`](../functions/lib/activeUsers.js). The scheduled ones use
`onSchedule` from `firebase-functions/v2` (the Firebase CLI creates their Cloud Scheduler jobs);
the presence triggers use `onValueCreated`/`onValueDeleted` from `firebase-functions/v2/database`.

| Function | Trigger / default schedule | What it does |
|----------|------------------|--------------|
| `activateScheduledRooms` | every 15 minutes | Sets scheduled rooms to active once `scheduledFor` has passed |
| `scheduledRoomCleanup` | every 15 minutes | Deletes incomplete ("dead") rooms; removes members not seen for 5 minutes and clears their `userRooms` entry; deletes rooms that are empty past their grace period (default 2 minutes), whose members were all inactive for 2 minutes, that are completed, or whose timer ended (default 60 s ago), together with their chat; clears `userRooms` entries for missing rooms; recounts `stats/activeUsers` from `presence` |
| `onPresenceCreated` | `presence/{uid}` created | Increments `stats/activeUsers` (transaction) |
| `onPresenceDeleted` | `presence/{uid}` deleted | Decrements `stats/activeUsers` (transaction, never below 0); entries already older than the active window are not subtracted |
| `scheduledUserCleanup` | every 6 hours | Deletes `users` entries created more than 24 hours ago and `presence` entries not updated for 24 hours |

The active-user count is maintained incrementally by the two triggers and recomputed by
`scheduledRoomCleanup` every 15 minutes. Heartbeats only update an existing presence entry, so
they don't invoke a function; only joins and departures do. The incremental counter can drift
(an `onDisconnect` that never fired, a lost or duplicated event, a tab whose heartbeat stalled
and later resumed); the recount corrects it, so the count is at most a few users off for at
most one cleanup interval.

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
be restricted to the app's domains; see [App Check and API key restrictions](#app-check-and-api-key-restrictions).

## App Check and API key restrictions

The client turns on [Firebase App Check](https://firebase.google.com/docs/app-check) with
reCAPTCHA v3 when `REACT_APP_RECAPTCHA_SITE_KEY` is set (see `.env.example`). The web API key is
created by Firebase for the web app and is not managed by Terraform, so it is restricted with
gcloud.

Manual steps for the project owner:

1. Create a reCAPTCHA v3 site key for `timerapp-2997d.web.app`, `timerapp-2997d.firebaseapp.com`
   and `localhost`.
2. Firebase console → App Check → Apps → register the web app with the reCAPTCHA v3 provider
   (paste the secret key).
3. Set `REACT_APP_RECAPTCHA_SITE_KEY` in the build environment (CI secret) and redeploy hosting.
4. For local development: App Check → Apps → ⋮ → Manage debug tokens → add a token and put it in
   `REACT_APP_APPCHECK_DEBUG_TOKEN` in `.env.local` (never in production).
5. Watch App Check → APIs → Realtime Database metrics until almost all requests are verified,
   then click **Enforce** for Realtime Database (and Cloud Storage if used).
6. Restrict the browser API key to the app's domains:

   ```bash
   gcloud services api-keys list --project timerapp-2997d   # find the "Browser key (auto created by Firebase)"
   gcloud services api-keys update KEY_ID --project timerapp-2997d \
     --allowed-referrers="https://timerapp-2997d.web.app/*,https://timerapp-2997d.firebaseapp.com/*,http://localhost:3000/*,http://localhost/*"
   ```

   Keep the existing API restrictions (the list of Firebase APIs) on the key.

## Hosting

`firebase.json` serves `build/` with a rewrite of all paths to `index.html`, long-lived caching
for hashed static assets and a one-hour cache for `index.html`. Live site:
<https://timerapp-2997d.web.app>.
