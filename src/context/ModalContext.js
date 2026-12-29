import React, { createContext, useContext, useState, useCallback } from 'react';
import { Info, CircleHelp, PenLine } from 'lucide-react';
import useDialogFocus from '../hooks/useDialogFocus';
import { Button, Modal } from '../components/ui';
import '../styles/ff-settings.css';

const ModalContext = createContext(null);

export const ModalProvider = ({ children, theme = {} }) => {
  const [modal, setModal] = useState(null);

  const hide = useCallback(() => setModal(null), []);

  const alert = useCallback((message, title = 'Info') => {
    return new Promise((resolve) => {
      setModal({ type: 'alert', title, message, resolve, theme });
    });
  }, [theme]);

  const confirm = useCallback((message, title = 'Confirm') => {
    return new Promise((resolve) => {
      setModal({ type: 'confirm', title, message, resolve, theme });
    });
  }, [theme]);

  const prompt = useCallback((message, defaultValue = '', title = 'Input') => {
    return new Promise((resolve) => {
      setModal({ type: 'prompt', title, message, defaultValue, resolve, theme });
    });
  }, [theme]);

  const value = { alert, confirm, prompt, hide };

  return (
    <ModalContext.Provider value={value}>
      {children}
      {modal && <ModalDialog modal={modal} setModal={setModal} />}
    </ModalContext.Provider>
  );
};

const DIALOG_ICONS = { alert: Info, confirm: CircleHelp, prompt: PenLine };

// Escape cancels: alerts resolve true (acknowledged), confirm false, prompt null.
function ModalDialog({ modal, setModal }) {
  const settle = (value) => {
    modal.resolve(value);
    setModal(null);
  };
  const cancel = () => settle(modal.type === 'alert' ? true : modal.type === 'confirm' ? false : null);
  const dialogRef = useDialogFocus({ onClose: cancel });

  const submit = () => {
    if (modal.type === 'prompt') {
      const input = document.getElementById('modal-prompt-input');
      settle(input ? input.value : modal.defaultValue);
    } else {
      settle(true);
    }
  };

  const Icon = DIALOG_ICONS[modal.type] || Info;
  const footer = (
    <>
      {modal.type !== 'alert' && (
        <Button variant="secondary" onClick={() => settle(modal.type === 'confirm' ? false : null)}>
          Cancel
        </Button>
      )}
      <Button variant="primary" onClick={submit}>
        {modal.type === 'alert' ? 'OK' : modal.type === 'confirm' ? 'Yes' : 'Save'}
      </Button>
    </>
  );

  return (
    <Modal
      dialogRef={dialogRef}
      onClose={cancel}
      role={modal.type === 'alert' ? 'alertdialog' : 'dialog'}
      titleId="app-modal-title"
      describedBy="app-modal-message"
      title={modal.title}
      icon={<Icon size={20} strokeWidth={1.75} aria-hidden="true" />}
      size="sm"
      hideClose
      className="ff-app-dialog"
      footer={footer}
    >
      <div id="app-modal-message" className="ff-app-dialog__message">{modal.message}</div>
      {modal.type === 'prompt' && (
        <input
          data-autofocus
          aria-label={modal.title}
          defaultValue={modal.defaultValue}
          id="modal-prompt-input"
          className="ff-input"
          onKeyDown={(e) => {
            if (e.key === 'Enter') settle(e.target.value);
          }}
        />
      )}
    </Modal>
  );
}

export const useModal = () => {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('useModal must be used within ModalProvider');
  return ctx;
};

export default ModalContext;
