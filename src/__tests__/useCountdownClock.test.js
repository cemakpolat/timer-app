import { useRef, useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import useCountdownClock from '../hooks/useCountdownClock';
import useTimerCompletionFlow, { COMPLETION_DELAY_MS } from '../hooks/useTimerCompletionFlow';
import {
  createClockAnchor,
  getClockValue,
  getCountdownEndsAt,
  getLeftoverMs,
} from '../utils/timerClock';

const START = new Date('2026-01-01T10:00:00Z').getTime();
let hidden = false;

function setHidden(value) {
  hidden = value;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

// Simulates a hidden tab where the browser keeps firing (throttled) timers.
function hideWhileTimersRun(ms) {
  setHidden(true);
  advance(ms);
  setHidden(false);
}

// Simulates a hidden tab where the browser suspends timers entirely.
function hideWhileTimersFrozen(ms) {
  setHidden(true);
  jest.setSystemTime(Date.now() + ms);
  setHidden(false);
}

// Advances in small steps so React flushes effects between timer callbacks,
// as it would in a browser.
function advance(ms) {
  for (let left = ms; left > 0; left -= 250) {
    act(() => {
      jest.advanceTimersByTime(Math.min(250, left));
    });
  }
}

function useClockHarness({ initialTime = 0, initialMode = 'timer' } = {}) {
  const [time, setTime] = useState(initialTime);
  const [isRunning, setIsRunning] = useState(false);
  const [mode, setMode] = useState(initialMode);
  const [completions, setCompletions] = useState(0);
  useCountdownClock({
    time,
    setTime,
    isRunning,
    mode,
    onComplete: () => {
      setIsRunning(false);
      setCompletions((n) => n + 1);
    },
  });
  return { time, setTime, isRunning, setIsRunning, mode, setMode, completions };
}

// Wires the clock to the real completion flow used by App for intervals and sequences.
function usePhaseHarness({ mode, work = 0, rest = 0, rounds = 1, sequence = [] }) {
  const [time, setTime] = useState(mode === 'interval' ? work : 0);
  const [isRunning, setIsRunning] = useState(false);
  const [isWork, setIsWork] = useState(true);
  const [currentRound, setCurrentRound] = useState(1);
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSession, setCompletedSession] = useState(null);
  const currentStepRef = useRef(0);
  currentStepRef.current = currentStep;
  const sequenceRef = useRef(sequence);
  const noop = () => {};

  const handleComplete = useTimerCompletionFlow({
    addToHistory: noop,
    ambientSoundType: 'None',
    currentRound,
    currentStepRef,
    formatTime: String,
    getSoundFile: () => null,
    initialTime: 0,
    isWork,
    mode,
    playAlarm: noop,
    repeatEnabled: false,
    rest,
    rounds,
    saved: [],
    seqName: 'Test',
    sequenceRef,
    setActiveFeatureTab: noop,
    setActiveMainTab: noop,
    setActiveScene: noop,
    setCompletedSession,
    setConfettiActiveDuration: noop,
    setCurrentRound,
    setCurrentStep,
    setCurrentTimerScene: noop,
    setIsRunning,
    setIsTransitioning: noop,
    setIsWork,
    setShowCelebration: noop,
    setTheme: noop,
    setTime,
    startAmbient: noop,
    stopAmbient: noop,
    theme: { accent: '#000' },
    work,
  });

  useCountdownClock({
    time,
    setTime,
    isRunning,
    mode,
    onComplete: handleComplete,
    phaseGapMs: COMPLETION_DELAY_MS,
  });

  return { time, setTime, isRunning, setIsRunning, isWork, currentRound, currentStep, completedSession };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(START);
  hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
});

afterEach(() => {
  jest.useRealTimers();
  delete document.hidden;
});

describe('timerClock', () => {
  it('derives countdown and stopwatch values from the wall clock', () => {
    const anchor = createClockAnchor(60, START);
    expect(getClockValue(anchor, false, START + 999)).toBe(60);
    expect(getClockValue(anchor, false, START + 1000)).toBe(59);
    expect(getClockValue(anchor, false, START + 120000)).toBe(0);
    expect(getClockValue(anchor, true, START + 2500)).toBe(62);
    expect(getCountdownEndsAt(anchor)).toBe(START + 60000);
    expect(getLeftoverMs(anchor, 58, START + 2400)).toBe(400);
  });
});

describe('useCountdownClock', () => {
  it('counts 60 seconds in a hidden tab as 60 seconds when timers keep running', () => {
    const { result } = renderHook(() => useClockHarness({ initialTime: 300 }));
    act(() => result.current.setIsRunning(true));

    hideWhileTimersRun(60000);

    expect(result.current.time).toBe(240);
  });

  it('counts 60 seconds in a hidden tab as 60 seconds when timers are suspended', () => {
    const { result } = renderHook(() => useClockHarness({ initialTime: 300 }));
    act(() => result.current.setIsRunning(true));

    hideWhileTimersFrozen(60000);

    expect(result.current.time).toBe(240);
    advance(1000);
    expect(result.current.time).toBe(239);
  });

  it('counts a stopwatch accurately across a hidden tab', () => {
    const { result } = renderHook(() => useClockHarness({ initialMode: 'stopwatch' }));
    act(() => result.current.setIsRunning(true));

    advance(5000);
    hideWhileTimersRun(60000);
    expect(result.current.time).toBe(65);

    hideWhileTimersFrozen(60000);
    expect(result.current.time).toBe(125);
  });

  it('completes a countdown that ran out while the tab was hidden', () => {
    const { result } = renderHook(() => useClockHarness({ initialTime: 30 }));
    act(() => result.current.setIsRunning(true));

    hideWhileTimersFrozen(60000);

    expect(result.current.time).toBe(0);
    expect(result.current.completions).toBe(1);
    expect(result.current.isRunning).toBe(false);
  });

  it('does not count time spent paused, even while hidden, and keeps partial seconds', () => {
    const { result } = renderHook(() => useClockHarness({ initialTime: 100 }));
    act(() => result.current.setIsRunning(true));

    advance(10500);
    expect(result.current.time).toBe(90);

    act(() => result.current.setIsRunning(false));
    hideWhileTimersRun(60000);
    hideWhileTimersFrozen(60000);
    expect(result.current.time).toBe(90);

    act(() => result.current.setIsRunning(true));
    advance(500);
    expect(result.current.time).toBe(89);

    hideWhileTimersFrozen(30000);
    expect(result.current.time).toBe(59);
  });

  it('pauses and resumes a stopwatch with time in a hidden tab', () => {
    const { result } = renderHook(() => useClockHarness({ initialMode: 'stopwatch' }));
    act(() => result.current.setIsRunning(true));
    hideWhileTimersFrozen(20000);
    act(() => result.current.setIsRunning(false));

    hideWhileTimersFrozen(60000);
    expect(result.current.time).toBe(20);

    act(() => result.current.setIsRunning(true));
    hideWhileTimersRun(10000);
    expect(result.current.time).toBe(30);
  });

  it('re-anchors when the time is changed while running', () => {
    const { result } = renderHook(() => useClockHarness({ initialTime: 100 }));
    act(() => result.current.setIsRunning(true));
    advance(10000);

    act(() => result.current.setTime(300));
    hideWhileTimersFrozen(60000);

    expect(result.current.time).toBe(240);
  });
});

describe('useCountdownClock with interval and sequence phases', () => {
  it('runs interval phases with time in a hidden tab, carrying over time across phase changes', () => {
    const { result } = renderHook(() => usePhaseHarness({ mode: 'interval', work: 20, rest: 10, rounds: 2 }));
    act(() => result.current.setIsRunning(true));

    // 25s hidden: the 20s work phase ends 5s before the tab becomes visible.
    hideWhileTimersFrozen(25000);
    expect(result.current.time).toBe(0);
    advance(COMPLETION_DELAY_MS);

    expect(result.current.isWork).toBe(false);
    expect(result.current.isRunning).toBe(true);
    expect(result.current.time).toBe(5);

    // Timers keep firing while hidden: finish rest and most of round 2 work.
    hideWhileTimersRun(20000);
    expect(result.current.currentRound).toBe(2);
    expect(result.current.isWork).toBe(true);
    expect(result.current.time).toBe(20 - 14);
  });

  it('completes all interval rounds that elapsed while the tab was hidden', () => {
    const { result } = renderHook(() => usePhaseHarness({ mode: 'interval', work: 20, rest: 10, rounds: 2 }));
    act(() => result.current.setIsRunning(true));

    hideWhileTimersRun(5 * 60000);

    expect(result.current.isRunning).toBe(false);
    expect(result.current.completedSession).toEqual(expect.objectContaining({ type: 'Interval' }));
  });

  it('runs sequence steps with time in a hidden tab', () => {
    const sequence = [
      { name: 'A', duration: 30, unit: 'sec' },
      { name: 'B', duration: 1, unit: 'min' },
      { name: 'C', duration: 10, unit: 'sec' },
    ];
    const { result } = renderHook(() => usePhaseHarness({ mode: 'sequence', sequence }));
    act(() => {
      result.current.setTime(30);
      result.current.setIsRunning(true);
    });

    hideWhileTimersFrozen(40000);
    advance(COMPLETION_DELAY_MS);

    expect(result.current.currentStep).toBe(1);
    expect(result.current.time).toBe(60 - 10);

    // Pause step B, spend time hidden, then resume.
    act(() => result.current.setIsRunning(false));
    hideWhileTimersFrozen(120000);
    expect(result.current.time).toBe(50);
    act(() => result.current.setIsRunning(true));

    hideWhileTimersRun(55000);
    expect(result.current.currentStep).toBe(2);
    expect(result.current.time).toBe(10 - 4);

    hideWhileTimersRun(10000);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.completedSession).toEqual(expect.objectContaining({ type: 'Sequence' }));
  });
});
