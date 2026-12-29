/**
 * Pure helpers for multi-step (composite) focus room timers.
 *
 * A composite room timer is written once, when it starts:
 *   timer: { startedAt, endsAt, duration, startStep, composite: true }
 * where endsAt/duration cover the whole sequence from startStep to the last step.
 * Every client derives the current step from startedAt + the step durations, so all
 * members agree on the step without anyone writing to the room on step transitions.
 */

export function getStepDurationSec(step) {
  if (!step) return 0;
  const duration = Number(step.duration) || 0;
  return step.unit === 'sec' || step.unit === 'seconds' ? duration : duration * 60;
}

export function getCompositeItems(room) {
  const composite = room && room.compositeTimer;
  if (!composite) return [];
  return composite.steps || composite.exercises || [];
}

export function getCompositeTotalSec(items, startStep = 0) {
  return items.slice(startStep).reduce((total, step) => total + getStepDurationSec(step), 0);
}

/**
 * Compute the timer state of a room at `now`.
 * Returns null when the room has no running timer.
 */
export function computeRoomTimerState(room, now = Date.now()) {
  const timer = room && room.timer;
  if (!timer || typeof timer.startedAt !== 'number' || typeof timer.endsAt !== 'number') return null;

  const items = getCompositeItems(room);
  const isComposite = room.timerType === 'composite' && timer.composite === true && items.length > 0;

  if (!isComposite) {
    // Single timers and legacy composite timers (one timer write per step)
    return {
      stepIndex: room.currentStep || 0,
      stepStartedAt: timer.startedAt,
      stepEndsAt: timer.endsAt,
      stepDurationSec: typeof timer.duration === 'number' ? timer.duration : Math.round((timer.endsAt - timer.startedAt) / 1000),
      sessionEndsAt: timer.endsAt,
      finished: now >= timer.endsAt,
    };
  }

  const startStep = Math.min(Math.max(0, timer.startStep || 0), items.length - 1);
  let stepStart = timer.startedAt;
  for (let i = startStep; i < items.length; i++) {
    const isLast = i === items.length - 1;
    let stepEnd = stepStart + getStepDurationSec(items[i]) * 1000;
    // Extensions push the session end out; they extend the last step.
    if (isLast) stepEnd = Math.max(stepEnd, timer.endsAt);
    if (now < stepEnd || isLast) {
      return {
        stepIndex: i,
        stepStartedAt: stepStart,
        stepEndsAt: stepEnd,
        stepDurationSec: Math.round((stepEnd - stepStart) / 1000),
        sessionEndsAt: Math.max(timer.endsAt, stepEnd),
        finished: now >= stepEnd && isLast,
      };
    }
    stepStart = stepEnd;
  }
  return null;
}

/**
 * Return a view of the room where `currentStep` is derived from the shared start time and
 * `timer` carries step-level fields (stepStartedAt, stepEndsAt, stepDurationSec).
 * `timer.endsAt` stays the end of the whole session.
 */
export function deriveRoomTimerView(room, now = Date.now()) {
  if (!room) return room;
  const state = computeRoomTimerState(room, now);
  if (!state) return room;
  return {
    ...room,
    currentStep: state.stepIndex,
    timer: {
      ...room.timer,
      stepStartedAt: state.stepStartedAt,
      stepEndsAt: state.stepEndsAt,
      stepDurationSec: state.stepDurationSec,
    },
  };
}
