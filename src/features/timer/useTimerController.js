import { useCallback, useEffect, useRef, useState } from 'react';
import useCountdownClock from '../../hooks/useCountdownClock';
import useTimerCompletionFlow, { COMPLETION_DELAY_MS } from '../../hooks/useTimerCompletionFlow';
import useTimerLogic from '../../hooks/useTimerLogic';
import { formatTime } from '../../utils/formatters';

const getStepSeconds = (step) => (
  step?.unit === 'sec' || step?.unit === 'seconds' ? step?.duration || 0 : (step?.duration || 0) * 60
);

const toast = (message, type, ttl) => {
  window.dispatchEvent(new CustomEvent('app-toast', { detail: { message, type, ttl } }));
};

/**
 * Single owner of the main timer for every mode (timer, stopwatch, interval,
 * sequence/composite and repeat): state, wall-clock countdown, completion
 * flow and the start/pause/resume/reset/skip handlers used by the UI.
 */
export default function useTimerController({
  activeMainTab,
  setActiveMainTab,
  setActiveFeatureTab,
  currentRoom,
  startRoomTimer,
  ambientSoundType,
  getSoundFile,
  playAlarm,
  startAmbient,
  stopAmbient,
  addToHistory,
  repeatEnabled,
  saved,
  theme,
  setTheme,
}) {
  const [mode, setMode] = useState('timer');
  const [isRunning, setIsRunning] = useState(false);
  const [time, setTime] = useState(0);

  // HH:MM:SS input states
  const [inputHours, setInputHours] = useState('');
  const [inputMinutes, setInputMinutes] = useState('');
  const [inputSeconds, setInputSeconds] = useState('');

  const [initialTime, setInitialTime] = useState(0);
  const [work, setWork] = useState(40);
  const [rest, setRest] = useState(20);
  const [rounds, setRounds] = useState(8);
  const [currentRound, setCurrentRound] = useState(1);
  const [isWork, setIsWork] = useState(true);
  const [sequence, setSequence] = useState([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [showBuilder, setShowBuilder] = useState(false);
  const [seqName, setSeqName] = useState('');

  const [isTransitioning, setIsTransitioning] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [completedSession, setCompletedSession] = useState(null);
  const [confettiActiveDuration, setConfettiActiveDuration] = useState(0); // in seconds, controls how long confetti animation plays

  // Active scene state
  const [activeScene, setActiveScene] = useState('none');
  // Only the setter of currentTimerScene is used.
  const [, setCurrentTimerScene] = useState('none');

  const handleCompleteRef = useRef(null);
  const currentStepRef = useRef(0);
  const sequenceRef = useRef([]);

  // Sync mode with activeMainTab when not running (but NOT during transitions)
  useEffect(() => {
    if (!isRunning && time === 0 && !isTransitioning) {
      if (activeMainTab === 'composite') {
        setMode('sequence');
      } else if (activeMainTab !== 'stopwatch') {
        setMode(activeMainTab);
      }
    }
  }, [activeMainTab, isRunning, time, isTransitioning]);

  // Countdown, interval, sequence and stopwatch all derive their displayed time
  // from the wall clock, so hidden tabs and pause/resume stay accurate.
  useCountdownClock({
    time,
    setTime,
    isRunning,
    mode,
    onComplete: () => handleCompleteRef.current?.(),
    phaseGapMs: COMPLETION_DELAY_MS,
  });

  // Manage confetti visibility based on duration
  useEffect(() => {
    if (showCelebration && confettiActiveDuration > 0) {
      const timer = setTimeout(() => {
        setConfettiActiveDuration(0); // Stop confetti after its duration
      }, confettiActiveDuration * 1000);
      return () => clearTimeout(timer);
    }
  }, [showCelebration, confettiActiveDuration]);

  // Handle scene changes for Focus Room composite timers
  useEffect(() => {
    if (currentRoom && currentRoom.timerType === 'composite' && currentRoom.compositeTimer?.steps) {
      const currentStepData = currentRoom.compositeTimer.steps[currentRoom.currentStep || 0];
      if (currentStepData && currentStepData.scene && currentStepData.scene !== 'none') {
        setActiveScene(currentStepData.scene);
        setCurrentTimerScene(currentStepData.scene);
      } else {
        setActiveScene('none');
        setCurrentTimerScene('none');
      }
    }
  }, [currentRoom, currentRoom?.currentStep, currentRoom?.timerType]);

  const handleComplete = useTimerCompletionFlow({
    addToHistory,
    ambientSoundType,
    currentRound,
    currentStepRef,
    formatTime,
    getSoundFile,
    initialTime,
    isWork,
    mode,
    playAlarm,
    repeatEnabled,
    rest,
    rounds,
    saved,
    seqName,
    sequenceRef,
    setActiveFeatureTab,
    setActiveMainTab,
    setActiveScene,
    setCompletedSession,
    setConfettiActiveDuration,
    setCurrentRound,
    setCurrentStep,
    setCurrentTimerScene,
    setIsRunning,
    setIsTransitioning,
    setIsWork,
    setShowCelebration,
    setTheme,
    setTime,
    startAmbient,
    stopAmbient,
    theme,
    work,
  });

  useEffect(() => {
    handleCompleteRef.current = handleComplete;
  }, [handleComplete]);

  // Keep refs in sync with state
  useEffect(() => {
    currentStepRef.current = currentStep;
  }, [currentStep]);

  useEffect(() => {
    sequenceRef.current = sequence;
  }, [sequence]);

  const {
    startTimer,
    startStopwatch,
    startInterval,
    pauseTimer,
    resetTimer,
    pauseStopwatch,
    resetStopwatch,
    startSequence,
  } = useTimerLogic({
    ambientSoundType,
    currentRoom,
    getSoundFile,
    initialTime,
    inputHours,
    inputMinutes,
    inputSeconds,
    sequence,
    setActiveScene,
    setCurrentRound,
    setCurrentStep,
    setCurrentTimerScene,
    setInitialTime,
    setInputHours,
    setInputMinutes,
    setInputSeconds,
    setIsRunning,
    setIsWork,
    setMode,
    setTime,
    startAmbient,
    startRoomTimer,
    stopAmbient,
    work,
  });

  const moveSequenceStep = (index, direction) => {
    const newSequence = [...sequence];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= newSequence.length) return;

    [newSequence[index], newSequence[targetIndex]] = [newSequence[targetIndex], newSequence[index]];
    setSequence(newSequence);
  };

  const returnToRoutinesIfNeeded = () => {
    // If we came from routines, return to routines tab
    if (seqName && window.localStorage.getItem('lastRoutineSource') === 'routines') {
      setActiveMainTab('routines');
      setActiveFeatureTab(null);
    }
  };

  // Pause/resume the running timer
  const toggleRunning = () => {
    const newRunningState = !isRunning;
    setIsRunning(newRunningState);
    if (newRunningState && ambientSoundType !== 'None') {
      // Start ambient sound when timer starts
      const soundFile = getSoundFile(ambientSoundType);
      if (soundFile) startAmbient(soundFile);
    } else if (!newRunningState) {
      // Stop ambient sound when timer pauses
      stopAmbient();
    }
  };

  // Restart timer instead of resetting to 0
  const restartTimer = () => {
    setIsRunning(false);
    setTimeout(() => {
      setIsRunning(true);
      if (ambientSoundType !== 'None') {
        const soundFile = getSoundFile(ambientSoundType);
        if (soundFile) startAmbient(soundFile);
      }
    }, 100);
    returnToRoutinesIfNeeded();
  };

  const cancelTimer = () => {
    setIsRunning(false);
    setTime(0);
    setCurrentStep(0);
    // Stop ambient sound when timer is canceled
    stopAmbient();
    returnToRoutinesIfNeeded();
  };

  const toggleStopwatch = () => {
    if (isRunning) {
      pauseStopwatch();
    } else {
      startStopwatch();
    }
  };

  const cancelStopwatch = () => {
    setIsRunning(false);
    setTime(0);
    // Stop ambient sound when stopwatch is canceled
    stopAmbient();
  };

  const dismissCelebration = () => {
    setShowCelebration(false);
    setCompletedSession(null);
    setTime(0);
    setCurrentStep(0);
    setCurrentRound(1);
    setMode('timer');
  };

  const restartCompletedSession = () => {
    setShowCelebration(false);
    if (completedSession?.type === 'Sequence' && sequence.length > 0) {
      startSequence();
    } else if (completedSession?.type === 'Interval') {
      startInterval();
    } else if (completedSession?.type === 'Timer') {
      startTimer(initialTime);
    }
  };

  const startSavedTimer = (timer) => (
    timer.isSequence
      ? (setSequence(timer.steps), startSequence(timer.steps))
      : startTimer(timer.duration * (timer.unit === 'min' ? 60 : 1), timer.scene || 'none')
  );

  const startRoutine = (workout) => {
    // Mark that we came from routines tab
    window.localStorage.setItem('lastRoutineSource', 'routines');
    // If workout has exercises (composite/sequence), start as sequence
    if (workout.exercises && workout.exercises.length > 0) {
      const workoutSequence = workout.exercises.map(step => ({ ...step, accent: step.accent || step.color }));
      setSequence(workoutSequence);
      setSeqName(workout.name);

      // If in a room, start composite timer in room immediately
      if (currentRoom) {
        const firstDuration = workoutSequence[0].unit === 'sec' || workoutSequence[0].unit === 'seconds' ? workoutSequence[0].duration : workoutSequence[0].duration * 60;
        startRoomTimer(firstDuration, 'composite', { steps: workoutSequence, currentStep: 0 });
      } else {
        // Switch to timer tab and start the sequence (passing the sequence data directly)
        setActiveMainTab('timer');
        startSequence(workoutSequence);
      }
      return;
    }

    // Otherwise treat as a single timer and start immediately
    const durationSec = workout.duration || (workout.unit === 'min' ? (workout.durationMinutes || workout.duration) * 60 : workout.duration);
    const scene = workout.scene || workout.category || 'none';
    if (typeof durationSec === 'number' && durationSec > 0) {
      // Switch to timer tab and start timer
      setActiveMainTab('timer');
      startTimer(durationSec, scene);
    }
  };

  // Load a timer shared through a `?timer=` link.
  const applySharedTimer = useCallback((decoded) => {
    if (decoded.type === 'quick') {
      // Quick timer from URL
      setMode('timer');
      const totalSeconds = (decoded.h || 0) * 3600 + (decoded.m || 0) * 60 + (decoded.s || 0);
      if (totalSeconds > 0) {
        setTime(totalSeconds);
        setInitialTime(totalSeconds);
        toast(`Timer loaded: ${formatTime(totalSeconds)}`, 'info', 3000);
      }
    } else if (decoded.type === 'interval') {
      // Interval timer from URL
      setMode('interval');
      setWork(decoded.work || 40);
      setRest(decoded.rest || 20);
      setRounds(decoded.rounds || 8);
      toast(`Interval loaded: ${decoded.work}s / ${decoded.rest}s × ${decoded.rounds}`, 'info', 3000);
    }
  }, []);

  // Back to the initial timer state (used by "clear all cache").
  const resetTimerState = () => {
    setMode('timer');
    setIsRunning(false);
    setTime(0);
    setInputHours('');
    setInputMinutes('');
    setInputSeconds('');
    setInitialTime(0);
    setWork(40);
    setRest(20);
    setRounds(8);
    setCurrentRound(1);
    setIsWork(true);
    setSequence([]);
    setCurrentStep(0);
    setSeqName('');
    setShowBuilder(false);
  };

  const isActive = isRunning || time > 0 || isTransitioning;
  const isIdle = !isRunning && time === 0 && !isTransitioning;
  const showWarning = time <= 10 && time >= 0 && (isRunning || isTransitioning) && mode !== 'stopwatch';
  const showCritical = time <= 5 && time >= 0 && (isRunning || isTransitioning) && mode !== 'stopwatch';
  const currentStepTotalTime = mode === 'sequence' ? getStepSeconds(sequence[currentStep]) : initialTime;

  return {
    mode,
    setMode,
    isRunning,
    setIsRunning,
    time,
    setTime,
    inputHours,
    setInputHours,
    inputMinutes,
    setInputMinutes,
    inputSeconds,
    setInputSeconds,
    initialTime,
    setInitialTime,
    work,
    setWork,
    rest,
    setRest,
    rounds,
    setRounds,
    currentRound,
    sequence,
    setSequence,
    currentStep,
    showBuilder,
    setShowBuilder,
    seqName,
    setSeqName,
    isTransitioning,
    showCelebration,
    completedSession,
    confettiActiveDuration,
    activeScene,
    setActiveScene,
    isActive,
    isIdle,
    showWarning,
    showCritical,
    currentStepTotalTime,
    startTimer,
    startStopwatch,
    startInterval,
    startSequence,
    pauseTimer,
    resetTimer,
    resetStopwatch,
    toggleRunning,
    restartTimer,
    cancelTimer,
    toggleStopwatch,
    cancelStopwatch,
    dismissCelebration,
    restartCompletedSession,
    startSavedTimer,
    startRoutine,
    moveSequenceStep,
    applySharedTimer,
    resetTimerState,
  };
}
