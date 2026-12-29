// Wall-clock based timer math. Displayed values are derived from Date.now()
// instead of being decremented per tick, so throttled or suspended intervals
// (e.g. in hidden tabs) can never make a timer drift or double count.

// How often the display is refreshed. Values only change once per second, but
// polling more often keeps the display accurate when intervals fire late.
export const TICK_INTERVAL_MS = 250;

// An anchor pins a displayed value (seconds) to the wall-clock time at which
// it was showing. For a countdown, the end time is startedAt + value * 1000.
export function createClockAnchor(value, startedAt) {
  return { value, startedAt };
}

export function getElapsedSeconds(anchor, now) {
  return Math.max(0, Math.floor((now - anchor.startedAt) / 1000));
}

export function getClockValue(anchor, isStopwatch, now) {
  const elapsed = getElapsedSeconds(anchor, now);
  return isStopwatch ? anchor.value + elapsed : Math.max(0, anchor.value - elapsed);
}

export function getCountdownEndsAt(anchor) {
  return anchor.startedAt + anchor.value * 1000;
}

// Milliseconds that have elapsed beyond the last displayed value. Kept across a
// pause so that pausing and resuming does not lose or gain partial seconds.
export function getLeftoverMs(anchor, displayedValue, now) {
  const displayedElapsedMs = Math.abs(displayedValue - anchor.value) * 1000;
  return Math.max(0, now - anchor.startedAt - displayedElapsedMs);
}
