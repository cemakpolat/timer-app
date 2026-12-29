/**
 * Helpers for the active-user count. The server keeps the count at `stats/activeUsers`
 * (see functions/lib/activeUsers.js); clients read that single number instead of the presence list.
 */

export const ACTIVE_USERS_PATH = 'stats/activeUsers';
export const ACTIVE_WINDOW_MS = 5 * 60 * 1000;

/** Turns a stored count (possibly missing or malformed) into a non-negative integer. */
export function normalizeActiveUsersCount(value) {
  const n = typeof value === 'number' ? value : Number(value);
  if (value === null || value === undefined || value === '' || !Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

/** Counts presence entries seen within the window (used by the mock service to mirror the server). */
export function countActivePresence(presence, now = Date.now(), windowMs = ACTIVE_WINDOW_MS) {
  if (!presence || typeof presence !== 'object') return 0;
  return Object.values(presence).filter(
    (p) => p && typeof p.lastSeen === 'number' && now - p.lastSeen < windowMs
  ).length;
}
