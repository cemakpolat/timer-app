# Cloud Functions configuration

`functions/index.js` reads these environment variables when it is loaded. Defaults apply when a
variable is not set.

| Variable | Default | Used by | Meaning |
|----------|---------|---------|---------|
| `CLEANUP_SCHEDULE` | `every 15 minutes` | `activateScheduledRooms`, `scheduledRoomCleanup` | Cloud Scheduler schedule |
| `STALE_THRESHOLD_MS` | `300000` (5 min) | `scheduledRoomCleanup` | A member whose `presence.lastSeen` is older is removed from the room |
| `PRESENCE_INACTIVE_THRESHOLD_MS` | `120000` (2 min) | `scheduledRoomCleanup` | A room is deleted when none of its remaining members was seen within this window |
| `EMPTY_ROOM_REMOVAL_DELAY_SEC` | `120` | `scheduledRoomCleanup` | Grace period before an empty room is deleted; a room's own `emptyRoomRemovalDelaySec` takes precedence |
| `ENDED_ROOM_REMOVAL_DELAY_SEC` | `60` | `scheduledRoomCleanup` | Delay after a room's timer ended before the room and its chat are deleted; rooms flagged `completed` are deleted on the next run |
| `ACTIVE_USERS_WINDOW_MS` | `300000` (5 min) | `scheduledRoomCleanup`, `onPresenceCreated`, `onPresenceDeleted` | Presence entries seen within this window count toward `stats/activeUsers` |
| `USER_CLEANUP_SCHEDULE` | `every 6 hours` | `scheduledUserCleanup` | Cloud Scheduler schedule |
| `USER_CLEANUP_AGE_MS` | `86400000` (24 h) | `scheduledUserCleanup` | `users` entries created earlier, and `presence` entries last seen earlier, are deleted |

`MAX_SESSION_DURATION_SEC` is read and logged but not used by any function. The 12-hour room
limit is enforced in the client (`FirebaseService.createFocusRoom`).

Schedules accept the Cloud Scheduler formats, e.g. `every 30 minutes` or cron syntax such as
`*/10 * * * *`.

## Setting values

These are 2nd gen functions, so use the Firebase CLI's dotenv support: create
`functions/.env` (all projects) or `functions/.env.timerapp-2997d` (this project only) with
`KEY=value` lines, for example:

```
CLEANUP_SCHEDULE=every 30 minutes
STALE_THRESHOLD_MS=600000
```

`firebase deploy --only functions` (run by CI on pushes to `main`) uploads them with the
functions. Schedules are fixed at deploy time, so a change only takes effect after a deploy.
Don't put secrets in these files; they are not ignored by git.

## Checking the active values

Each function instance logs its configuration when it starts
(`Cloud Function Configuration: ...`). See Firebase console → Functions → Logs, or
`firebase functions:log --project timerapp-2997d`.

## Related client settings

- Presence heartbeat: 60 s (`src/hooks/usePresence.js`). Keep `STALE_THRESHOLD_MS` and
  `ACTIVE_USERS_WINDOW_MS` well above it.
- Room expiration dialog grace period: 120 s
  (`src/components/FocusRooms/RoomExpirationModal.js`).
