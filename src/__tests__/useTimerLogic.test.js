import { act, renderHook } from '@testing-library/react';
import useTimerLogic from '../hooks/useTimerLogic';

function createHookProps(overrides = {}) {
  return {
    ambientSoundType: 'None',
    currentRoom: null,
    getSoundFile: vi.fn(() => null),
    initialTime: 1500,
    inputHours: '',
    inputMinutes: '',
    inputSeconds: '',
    sequence: [],
    setActiveScene: vi.fn(),
    setCurrentRound: vi.fn(),
    setCurrentStep: vi.fn(),
    setCurrentTimerScene: vi.fn(),
    setInitialTime: vi.fn(),
    setInputHours: vi.fn(),
    setInputMinutes: vi.fn(),
    setInputSeconds: vi.fn(),
    setIsRunning: vi.fn(),
    setIsWork: vi.fn(),
    setMode: vi.fn(),
    setTime: vi.fn(),
    startAmbient: vi.fn(),
    startRoomTimer: vi.fn(),
    stopAmbient: vi.fn(),
    work: 40,
    ...overrides,
  };
}

describe('useTimerLogic', () => {
  it('resets the timer back to the initial duration', () => {
    const props = createHookProps({ initialTime: 900 });
    const { result } = renderHook(() => useTimerLogic(props));

    act(() => {
      result.current.resetTimer();
    });

    expect(props.setIsRunning).toHaveBeenCalledWith(false);
    expect(props.setTime).toHaveBeenCalledWith(900);
    expect(props.stopAmbient).toHaveBeenCalledTimes(1);
  });

  it('starts a provided sequence immediately without depending on existing sequence state', () => {
    const props = createHookProps();
    const sequenceData = [{ duration: 5, unit: 'min', scene: 'focus' }];
    const { result } = renderHook(() => useTimerLogic(props));

    act(() => {
      result.current.startSequence(sequenceData);
    });

    expect(props.setMode).toHaveBeenCalledWith('sequence');
    expect(props.setCurrentStep).toHaveBeenCalledWith(0);
    expect(props.setTime).toHaveBeenCalledWith(300);
    expect(props.setIsRunning).toHaveBeenCalledWith(true);
    expect(props.setActiveScene).toHaveBeenCalledWith('focus');
    expect(props.setCurrentTimerScene).toHaveBeenCalledWith('focus');
  });
});