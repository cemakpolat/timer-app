# Cloud Functions

Scheduled and database-triggered Cloud Functions (2nd gen, Node.js 22) for the Realtime
Database. Entry point: `index.js`. The decision logic is in `lib/roomCleanup.js` and
`lib/activeUsers.js`, tested in `test/`.

| Function | Trigger / default schedule | Purpose |
|----------|------------------|---------|
| `activateScheduledRooms` | every 15 minutes (`CLEANUP_SCHEDULE`) | Activate scheduled rooms whose `scheduledFor` has passed |
| `scheduledRoomCleanup` | every 15 minutes (`CLEANUP_SCHEDULE`) | Remove inactive members and dead, empty or abandoned rooms; recount `stats/activeUsers` |
| `onPresenceCreated` | `presence/{uid}` created | Increment `stats/activeUsers` |
| `onPresenceDeleted` | `presence/{uid}` deleted | Decrement `stats/activeUsers` |
| `scheduledUserCleanup` | every 6 hours (`USER_CLEANUP_SCHEDULE`) | Remove old `users` and `presence` entries |

## Room cleanup

`scheduledRoomCleanup` is the only place that removes *other* people from rooms. For each room
in `/focusRooms`:

- Dead rooms (missing a valid `createdAt`, `name` or `createdBy`, e.g. a stub holding only
  `completed`) are deleted.
- Scheduled rooms are skipped until `activateScheduledRooms` activates them.
- Members whose `/presence/{uid}.lastSeen` is older than `STALE_THRESHOLD_MS` (5 min) are
  removed, and their `userRooms/{uid}` entry is cleared when it points to that room. If the
  owner is removed, `ownerDisconnected` is set.
- Rooms that are empty past their grace period, or whose remaining members were all inactive
  for `PRESENCE_INACTIVE_THRESHOLD_MS` (2 min), are deleted together with their members'
  `userRooms` entries.
- `userRooms` entries pointing at rooms that no longer exist are cleared.

The empty-room grace period is, in order of precedence:
`focusRooms/{roomId}/emptyRoomRemovalDelaySec`, the `EMPTY_ROOM_REMOVAL_DELAY_SEC` environment
variable, then 120 seconds. Each room's changes are written as one multi-path update, so a
failure in one room doesn't block the others.

## Active-user count

Clients show the number of active users by subscribing to `stats/activeUsers` (one number)
instead of downloading `presence`, which they can no longer list. The count is kept by:

- `onPresenceCreated` / `onPresenceDeleted`: +1 / −1 in a transaction (clamped at 0) when a
  presence entry appears or disappears. Heartbeats update an existing entry and don't trigger
  them. A deleted entry that was already older than `ACTIVE_USERS_WINDOW_MS` is not subtracted,
  so bulk deletions by `scheduledUserCleanup` don't push the count down.
- `scheduledRoomCleanup`: after the room cleanup it counts presence entries whose `lastSeen` is
  within `ACTIVE_USERS_WINDOW_MS` (5 min) and overwrites the counter, correcting any drift.

## User cleanup

`scheduledUserCleanup` deletes `users/{uid}` entries whose `createdAt` is older than
`USER_CLEANUP_AGE_MS` (24 h) and `presence/{uid}` entries whose `lastSeen` is older than that.

## Tests

```bash
npm ci
npm test        # node --test test/*.test.js
```

CI runs these tests before every deployment.

## Deployment

CI deploys the functions on every push to `main` (`firebase deploy --only functions`); see
[docs/CICD.md](../docs/CICD.md). To deploy by hand as a project member:

```bash
npm ci --prefix functions
firebase deploy --only functions --project timerapp-2997d
```

Configuration (schedules and thresholds): [CLOUD_FUNCTIONS_CONFIG.md](CLOUD_FUNCTIONS_CONFIG.md).

## Notes

- Each room cleanup run reads all of `/focusRooms`, `/presence` (twice: cleanup and recount)
  and `/userRooms`. That is fine at the
  current scale (at most 100 active rooms) but would need indexing if the data grows.
- Set a billing budget with alerts in the Google Cloud console (Billing → Budgets & alerts) and
  watch invocations in the Firebase console (Functions → Logs).
