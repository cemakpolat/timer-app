import { useEffect, useRef } from 'react';
import {
  TICK_INTERVAL_MS,
  createClockAnchor,
  getClockValue,
  getCountdownEndsAt,
  getLeftoverMs,
} from '../utils/timerClock';

// A finished countdown that restarts within this window (or while the tab is
// still hidden) is treated as the automatic next phase of an interval,
// sequence or repeating timer, and inherits the time that already passed.
const PHASE_CARRY_WINDOW_MS = 2000;

/**
 * Drives the main timer (countdown, interval, sequence and stopwatch modes)
 * from the wall clock. The displayed `time` is recomputed from the moment the
 * clock was started, so hidden tabs, throttled intervals and pause/resume can
 * neither skip nor double count seconds.
 *
 * @param {Object} options
 * @param {number} options.time - current displayed value in seconds
 * @param {Function} options.setTime - state setter for `time`
 * @param {boolean} options.isRunning
 * @param {string} options.mode - 'timer' | 'interval' | 'sequence' | 'stopwatch'
 * @param {Function} [options.onComplete] - called when a countdown reaches 0
 * @param {number} [options.phaseGapMs] - pause inserted between automatic phases
 */
export default function useCountdownClock({
  time,
  setTime,
  isRunning,
  mode,
  onComplete,
  phaseGapMs = 0,
}) {
  const isStopwatch = mode === 'stopwatch';

  const timeRef = useRef(time);
  timeRef.current = time;
  const setTimeRef = useRef(setTime);
  setTimeRef.current = setTime;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const anchorRef = useRef(null);
  const writtenRef = useRef(null);
  const pausedRef = useRef(null);
  const completionRef = useRef(null);

  useEffect(() => {
    if (!isRunning) return undefined;

    const startAt = Date.now();
    const value = timeRef.current;
    const paused = pausedRef.current;
    const completion = completionRef.current;
    pausedRef.current = null;
    completionRef.current = null;

    let startedAt = startAt;
    if (
      !isStopwatch
      && completion
      && completion.mode === mode
      && (document.hidden || startAt - completion.detectedAt <= PHASE_CARRY_WINDOW_MS)
    ) {
      // Next phase starts when the previous one actually ended, not when the
      // (possibly throttled) completion handler got around to starting it.
      startedAt = Math.min(startAt, completion.endsAt + phaseGapMs);
    } else if (paused && paused.mode === mode && paused.value === value) {
      startedAt = startAt - paused.leftoverMs;
    }

    anchorRef.current = createClockAnchor(value, startedAt);
    writtenRef.current = value;

    const tick = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const now = Date.now();
      const next = getClockValue(anchor, isStopwatch, now);
      if (!isStopwatch && next === 0 && !completionRef.current) {
        completionRef.current = { endsAt: getCountdownEndsAt(anchor), detectedAt: now, mode };
      }
      if (next !== writtenRef.current) {
        writtenRef.current = next;
        setTimeRef.current(next);
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) tick();
    };

    tick();
    const intervalId = setInterval(tick, TICK_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      const anchor = anchorRef.current;
      if (anchor) {
        pausedRef.current = {
          value: writtenRef.current,
          leftoverMs: getLeftoverMs(anchor, writtenRef.current, Date.now()),
          mode,
        };
      }
      anchorRef.current = null;
    };
  }, [isRunning, isStopwatch, mode, phaseGapMs]);

  // Re-anchor when something else (e.g. a phase change or reset) sets the time
  // while the clock is running.
  useEffect(() => {
    if (!isRunning || !anchorRef.current || time === writtenRef.current) return;
    anchorRef.current = createClockAnchor(time, Date.now());
    writtenRef.current = time;
    completionRef.current = null;
  }, [time, isRunning]);

  useEffect(() => {
    if (time === 0 && isRunning && mode !== 'stopwatch' && onCompleteRef.current) {
      onCompleteRef.current();
    }
  }, [time, isRunning, mode]);
}
