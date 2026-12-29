import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import useDialogFocus from '../hooks/useDialogFocus';

function Dialog({ onClose, closeOnEscape, autofocusLast = false }) {
  const ref = useDialogFocus({ onClose, closeOnEscape });
  return (
    <div ref={ref} role="dialog" aria-label="Test dialog">
      <button type="button">First</button>
      <button type="button" data-autofocus={autofocusLast ? true : undefined}>Last</button>
    </div>
  );
}

function Harness(props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      {open && <Dialog onClose={close} {...props} />}
    </>
  );
}

function openDialog(props) {
  render(<Harness {...props} />);
  const opener = screen.getByRole('button', { name: 'Open' });
  opener.focus();
  fireEvent.click(opener);
  return opener;
}

describe('useDialogFocus', () => {
  it('moves focus to the first focusable element on open', () => {
    openDialog();
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
  });

  it('prefers the [data-autofocus] element', () => {
    openDialog({ autofocusLast: true });
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();
  });

  it('wraps Tab and Shift+Tab inside the dialog', () => {
    openDialog();
    const first = screen.getByRole('button', { name: 'First' });
    const last = screen.getByRole('button', { name: 'Last' });

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();
  });

  it('closes on Escape and returns focus to the opener', () => {
    const opener = openDialog();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('ignores Escape when closeOnEscape is false', () => {
    openDialog({ closeOnEscape: false });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
