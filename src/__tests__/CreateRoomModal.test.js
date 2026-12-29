import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import CreateRoomModal from '../components/FocusRooms/CreateRoomModal';
import { ToastProvider } from '../context/ToastContext';
import { WORKOUT_TEMPLATES } from '../services/workoutTemplates';

const theme = { text: '#ffffff', background: '#000000', card: '#111111', accent: '#3b82f6', borderRadius: 8 };

const renderModal = (props = {}) => render(
  <ToastProvider theme={theme}>
    <CreateRoomModal theme={theme} onClose={() => {}} onCreateRoom={vi.fn()} {...props} />
  </ToastProvider>
);

describe('CreateRoomModal prefill', () => {
  beforeEach(() => window.localStorage.clear());

  it('prefills from a workout template and keeps the name the user types', () => {
    const template = WORKOUT_TEMPLATES[0];
    renderModal({ prefillTemplateId: template.id });

    const nameInput = screen.getByLabelText(/room name/i);
    expect(nameInput.value).toContain(template.name);

    fireEvent.change(nameInput, { target: { value: 'My own name' } });
    expect(nameInput.value).toBe('My own name');
  });
});
