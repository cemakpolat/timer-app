import { renderHook, act } from '@testing-library/react';
import { useTimers } from '../hooks/useTimers';

describe('useTimers', () => {
  beforeEach(() => localStorage.clear());

  test('routineTemplates reflects custom routine edits after timers-updated', () => {
    const routine = { id: 'custom-1', name: 'Mine', templateType: 'routine', exercises: [{ name: 'A', duration: 10, ambience: { sound: 'Fireplace' } }] };
    localStorage.setItem('customTimers', JSON.stringify([routine]));

    const { result } = renderHook(() => useTimers('routine'));
    const find = () => result.current.routineTemplates.find((t) => t.id === 'custom-1');
    expect(find().exercises[0].ambience.sound).toBe('Fireplace');

    act(() => {
      localStorage.setItem('customTimers', JSON.stringify([{ ...routine, exercises: [{ ...routine.exercises[0], ambience: { sound: 'Calm River' } }] }]));
      window.dispatchEvent(new CustomEvent('timers-updated'));
    });

    expect(find().exercises[0].ambience.sound).toBe('Calm River');
  });
});
