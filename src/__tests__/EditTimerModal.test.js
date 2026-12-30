import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import EditTimerModal from '../components/EditTimerModal';

const routine = {
  name: 'Workday',
  isSequence: true,
  exercises: [{ name: 'Deep focus', duration: 50, unit: 'min', type: 'work', color: '#9333ea' }],
};

const pick = (label, option) => {
  fireEvent.click(screen.getByRole('combobox', { name: label }));
  fireEvent.click(screen.getByRole('option', { name: option }));
};

test('ambience can be set on a step of a saved routine', () => {
  const onSave = vi.fn();
  render(<EditTimerModal timer={routine} onSave={onSave} onClose={() => {}} />);

  fireEvent.click(screen.getByRole('button', { name: /Deep focus/ }));
  pick('Scene colours', 'Deep Work');
  pick('Backdrop', 'Forest Trees');
  pick('Sound', 'Silence');
  expect(screen.getByRole('button', { name: /Deep focus/ })).toHaveTextContent('Deep Work · Forest Trees · Silence');

  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  expect(onSave.mock.calls[0][0].exercises[0]).toEqual({
    ...routine.exercises[0],
    scene: 'deepWork',
    ambience: { image: 'forest-trees', sound: 'None' },
  });
});
