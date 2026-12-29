import { act, renderHook } from '@testing-library/react';
import { vi } from 'vitest';
import useTimerController from '../features/timer/useTimerController';
import useTimerSharing from '../features/timer/useTimerSharing';

const renderController = (overrides = {}) => renderHook((props) => useTimerController(props), {
  initialProps: {
    activeMainTab: 'rooms',
    setActiveMainTab: vi.fn(),
    setActiveFeatureTab: vi.fn(),
    currentRoom: null,
    startRoomTimer: vi.fn(),
    ambientSoundType: 'none',
    getSoundFile: vi.fn(),
    playAlarm: vi.fn(),
    startAmbient: vi.fn(),
    stopAmbient: vi.fn(),
    addToHistory: vi.fn(),
    repeatEnabled: false,
    saved: [],
    theme: { bg: '#000', text: '#fff', accent: '#f00' },
    setTheme: vi.fn(),
    ...overrides,
  },
});

describe('useTimerController', () => {
  it('applies a shared quick timer after the tab/mode sync effect', () => {
    const { result } = renderController();
    expect(result.current.mode).toBe('rooms');

    act(() => result.current.applySharedTimer({ type: 'quick', h: 0, m: 1, s: 30 }));

    expect(result.current.mode).toBe('timer');
    expect(result.current.time).toBe(90);
    expect(result.current.initialTime).toBe(90);
    expect(result.current.isRunning).toBe(false);
  });

  it('applies a shared interval timer and falls back to defaults', () => {
    const { result } = renderController();

    act(() => result.current.applySharedTimer({ type: 'interval', work: 30, rounds: 3 }));

    expect(result.current.mode).toBe('interval');
    expect(result.current.work).toBe(30);
    expect(result.current.rest).toBe(20);
    expect(result.current.rounds).toBe(3);
  });

  it('resetTimerState restores the initial quick timer state', () => {
    const { result } = renderController();
    act(() => result.current.applySharedTimer({ type: 'interval', work: 10, rest: 5, rounds: 2 }));

    act(() => result.current.resetTimerState());

    expect(result.current.mode).toBe('timer');
    expect(result.current.time).toBe(0);
    expect(result.current.work).toBe(40);
    expect(result.current.rest).toBe(20);
  });
});

describe('useTimerSharing', () => {
  beforeEach(() => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn() } });
  });

  it('encodes the current quick timer into a ?timer= link', () => {
    const timer = { mode: 'timer', inputHours: '', inputMinutes: '5', inputSeconds: '', work: 40, rest: 20, rounds: 8 };
    const { result } = renderHook(() => useTimerSharing({ timer, saved: [] }));

    act(() => result.current.shareCurrentTimer());

    expect(result.current.showShareModal).toBe(true);
    const encoded = new URL(result.current.shareLink).searchParams.get('timer');
    expect(JSON.parse(atob(encoded))).toEqual({ type: 'quick', h: 0, m: 5, s: 0 });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(result.current.shareLink);
  });

  it('does not open the share modal when nothing is set up', () => {
    const timer = { mode: 'timer', inputHours: '', inputMinutes: '', inputSeconds: '' };
    const { result } = renderHook(() => useTimerSharing({ timer, saved: [] }));

    act(() => result.current.shareCurrentTimer());

    expect(result.current.showShareModal).toBe(false);
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
  });

  it('shares only non-sequence timers of the requested group', () => {
    const saved = [
      { name: 'A', group: 'G' },
      { name: 'B', group: 'G', isSequence: true },
      { name: 'C', group: 'Other' },
    ];
    const { result } = renderHook(() => useTimerSharing({ timer: {}, saved }));

    act(() => result.current.shareTimerGroup('G'));

    const encoded = new URL(result.current.shareLink).searchParams.get('import');
    expect(JSON.parse(atob(encoded))).toEqual({ group: 'G', timers: [{ name: 'A', group: 'G' }] });
  });
});
