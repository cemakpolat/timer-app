'use strict';

/**
 * Server-maintained active-user count at `stats/activeUsers`.
 *
 * Clients only read this single number instead of downloading the whole `presence` list.
 * It is kept up to date in two ways:
 * - Incrementally: RTDB triggers on presence entries being created (+1) or deleted (-1) adjust the
 *   counter in a transaction. Heartbeats only update an existing entry, so they don't invoke any
 *   function.
 * - By recount: the scheduled room cleanup counts the presence entries seen within the active
 *   window and overwrites the counter. This corrects any drift from the incremental updates
 *   (entries whose onDisconnect never fired, missed or duplicated trigger events, races).
 */

const ACTIVE_USERS_PATH = 'stats/activeUsers';
// Presence entries whose lastSeen is older than this don't count as active. Above the 60 s
// client heartbeat so hidden tabs with throttled timers still count.
const DEFAULT_ACTIVE_WINDOW_MS = 300000;

function isActivePresence(entry, now, windowMs = DEFAULT_ACTIVE_WINDOW_MS) {
  if (!entry || typeof entry !== 'object') return false;
  const lastSeen = entry.lastSeen;
  if (typeof lastSeen !== 'number' || !Number.isFinite(lastSeen)) return false;
  return now - lastSeen < windowMs;
}

function countActivePresence(presence, now, windowMs = DEFAULT_ACTIVE_WINDOW_MS) {
  if (!presence || typeof presence !== 'object') return 0;
  return Object.values(presence).filter((entry) => isActivePresence(entry, now, windowMs)).length;
}

/**
 * Counter change for a presence entry going from `before` to `after` (null when absent).
 * Entries that were already stale when deleted are not subtracted: the last recount did not
 * include them (e.g. bulk deletions by scheduledUserCleanup must not drive the count down).
 */
function presenceDelta(before, after, now, windowMs = DEFAULT_ACTIVE_WINDOW_MS) {
  return (isActivePresence(after, now, windowMs) ? 1 : 0) - (isActivePresence(before, now, windowMs) ? 1 : 0);
}

function nextCount(current, delta) {
  const base = typeof current === 'number' && Number.isFinite(current) ? current : 0;
  return Math.max(0, Math.round(base + delta));
}

/** Applies a presence change to the counter. Returns the delta that was applied. */
async function applyPresenceChange(db, before, after, { now = Date.now(), windowMs = DEFAULT_ACTIVE_WINDOW_MS } = {}) {
  const delta = presenceDelta(before, after, now, windowMs);
  if (delta !== 0) {
    await db.ref(ACTIVE_USERS_PATH).transaction((current) => nextCount(current, delta));
  }
  return delta;
}

/** Recomputes the counter from the presence list. Returns the new count. */
async function recountActiveUsers(db, { now = Date.now(), windowMs = DEFAULT_ACTIVE_WINDOW_MS, retry = (fn) => fn() } = {}) {
  const snap = await retry(() => db.ref('presence').get());
  const count = countActivePresence(snap.exists() ? snap.val() : null, now, windowMs);
  await retry(() => db.ref(ACTIVE_USERS_PATH).set(count));
  return count;
}

module.exports = {
  ACTIVE_USERS_PATH,
  DEFAULT_ACTIVE_WINDOW_MS,
  isActivePresence,
  countActivePresence,
  presenceDelta,
  nextCount,
  applyPresenceChange,
  recountActiveUsers,
};
