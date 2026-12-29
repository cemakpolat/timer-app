import { useEffect, useRef } from 'react';
import { announce } from '../../components/LiveRegion';

function describeDuration(totalSeconds) {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const parts = [];
  if (hours) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
  if (minutes) parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
  if (secs || parts.length === 0) parts.push(`${secs} second${secs === 1 ? '' : 's'}`);
  return parts.join(' ');
}

// Screen reader announcements for the local timer, kept sparse: state changes
// (started / paused / resumed / stopped / finished) and the remaining time once a minute.
export default function useTimerAnnouncements({ isActive, isRunning, time, mode, showCelebration }) {
  const previous = useRef({ isActive, isRunning, showCelebration });
  const countsDown = mode !== 'stopwatch';
  const lastMinuteAnnounced = useRef(null);

  useEffect(() => {
    const prev = previous.current;
    previous.current = { isActive, isRunning, showCelebration };

    if (showCelebration && !prev.showCelebration) {
      announce('Timer finished. Well done!');
      return;
    }
    if (isActive && !prev.isActive) {
      // The start message already says how much time is left
      lastMinuteAnnounced.current = time;
      announce(countsDown ? `Timer started, ${describeDuration(time)} remaining` : 'Stopwatch started');
      return;
    }
    if (!isActive && prev.isActive) {
      if (!showCelebration) announce(countsDown ? 'Timer stopped' : 'Stopwatch stopped');
      return;
    }
    if (isActive && prev.isRunning && !isRunning) {
      announce(countsDown ? `Timer paused, ${describeDuration(time)} remaining` : 'Stopwatch paused');
      return;
    }
    if (isActive && !prev.isRunning && isRunning) {
      announce(countsDown ? 'Timer resumed' : 'Stopwatch resumed');
    }
    // `time` is read for the message text only; ticks are handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, isRunning, showCelebration, countsDown]);

  useEffect(() => {
    if (!isRunning || !countsDown || time <= 0 || time % 60 !== 0) return;
    if (lastMinuteAnnounced.current === time) return;
    lastMinuteAnnounced.current = time;
    announce(`${describeDuration(time)} remaining`);
  }, [isRunning, countsDown, time]);
}

export { describeDuration };
