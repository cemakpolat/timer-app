import { computeRoomTimerState, deriveRoomTimerView } from '../utils/roomTimerSteps';
import { countActiveRooms, isRealRoom } from '../utils/roomUtils';
import { getStepDurationSec, getTotalDurationSec } from '../utils/duration';

const START = 1_000_000;
const steps = [
  { name: 'Warm up', duration: 30, unit: 'sec' },
  { name: 'Work', duration: 1, unit: 'min' },
  { name: 'Cool down', duration: 10, unit: 'seconds' },
];
const compositeRoom = (timerOverrides = {}) => ({
  timerType: 'composite',
  compositeTimer: { steps },
  currentStep: 0,
  timer: { startedAt: START, endsAt: START + 100_000, duration: 100, composite: true, startStep: 0, ...timerOverrides },
});

describe('computeRoomTimerState', () => {
  it.each([
    [0, 0],
    [29_999, 0],
    [30_000, 1],
    [89_999, 1],
    [90_000, 2],
    [99_999, 2],
  ])('at +%ims is on step %i', (offset, expected) => {
    expect(computeRoomTimerState(compositeRoom(), START + offset).stepIndex).toBe(expected);
  });

  it('gives every client the same step for the same shared start time', () => {
    const room = compositeRoom();
    const now = START + 45_000;
    // Clients receive their own copies of the room data
    const clients = [0, 1, 2].map(() => JSON.parse(JSON.stringify(room)));
    const states = clients.map((r) => computeRoomTimerState(r, now));
    states.forEach((state) => expect(state).toEqual(states[0]));
    expect(states[0]).toMatchObject({ stepIndex: 1, stepStartedAt: START + 30_000, stepEndsAt: START + 90_000, finished: false });
  });

  it('starts from startStep and stays on the last step once finished', () => {
    const room = compositeRoom({ startStep: 1, endsAt: START + 70_000, duration: 70 });
    expect(computeRoomTimerState(room, START).stepIndex).toBe(1);
    expect(computeRoomTimerState(room, START + 65_000).stepIndex).toBe(2);
    expect(computeRoomTimerState(room, START + 500_000)).toMatchObject({ stepIndex: 2, finished: true });
  });

  it('applies timer extensions to the last step', () => {
    const room = compositeRoom({ endsAt: START + 160_000 });
    expect(computeRoomTimerState(room, START + 120_000)).toMatchObject({ stepIndex: 2, stepEndsAt: START + 160_000 });
  });

  it('keeps legacy per-step timers on the stored step', () => {
    const room = { ...compositeRoom(), currentStep: 1, timer: { startedAt: START, endsAt: START + 60_000, duration: 60 } };
    expect(computeRoomTimerState(room, START + 45_000)).toMatchObject({ stepIndex: 1, stepEndsAt: START + 60_000 });
  });

  it('returns null without a timer', () => {
    expect(computeRoomTimerState({ timerType: 'single' }, START)).toBeNull();
  });
});

describe('deriveRoomTimerView', () => {
  it('derives currentStep and step fields while keeping the session end', () => {
    const view = deriveRoomTimerView(compositeRoom(), START + 95_000);
    expect(view.currentStep).toBe(2);
    expect(view.timer).toMatchObject({ endsAt: START + 100_000, stepStartedAt: START + 90_000, stepEndsAt: START + 100_000, stepDurationSec: 10 });
  });
});

describe('isRealRoom / countActiveRooms', () => {
  const real = { name: 'Room', createdBy: 'u1', createdAt: 1 };

  it('accepts complete, active rooms', () => {
    expect(isRealRoom(real)).toBe(true);
    expect(isRealRoom({ ...real, status: 'scheduled', completed: false })).toBe(true);
  });

  it.each([
    ['stub with only completed', { completed: true }],
    ['missing createdAt', { name: 'Room', createdBy: 'u1' }],
    ['missing name', { createdBy: 'u1', createdAt: 1 }],
    ['missing createdBy', { name: 'Room', createdAt: 1 }],
    ['completed flag', { ...real, completed: true }],
    ['completed status', { ...real, status: 'completed' }],
    ['null', null],
  ])('rejects %s', (_label, room) => {
    expect(isRealRoom(room)).toBe(false);
  });

  it('counts only real rooms', () => {
    expect(countActiveRooms({ a: real, b: { completed: true }, c: { ...real, status: 'completed' }, d: real })).toBe(2);
    expect(countActiveRooms(null)).toBe(0);
  });
});

describe('step durations', () => {
  it('treats sec/seconds as seconds and min/minutes as minutes', () => {
    expect(getTotalDurationSec([
      { duration: 30, unit: 'sec' },
      { duration: 15, unit: 'seconds' },
      { duration: 2, unit: 'min' },
      { duration: 1, unit: 'minutes' },
    ])).toBe(30 + 15 + 120 + 60);
  });

  it('uses the default unit only when a step has none', () => {
    expect(getStepDurationSec({ duration: 5 })).toBe(300);
    expect(getStepDurationSec({ duration: 5 }, 'sec')).toBe(5);
    expect(getStepDurationSec({ duration: '45', unit: 'sec' })).toBe(45);
    expect(getStepDurationSec(undefined)).toBe(0);
  });
});
