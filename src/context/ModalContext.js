import React, { createContext, useContext, useState, useCallback } from 'react';
import useDialogFocus from '../hooks/useDialogFocus';
import { getTextOpacity } from '../utils/colorContrast';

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

// Escape cancels: alerts resolve true (acknowledged), confirm false, prompt null.
function ModalDialog({ modal, setModal }) {
  const dialogRef = useDialogFocus({
    onClose: () => {
      modal.resolve(modal.type === 'alert' ? true : modal.type === 'confirm' ? false : null);
      setModal(null);
    },
  });

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)' }} />
        <div style={{ position: 'relative', zIndex: 1210, width: 'min(540px, 92%)' }}>
        <div ref={dialogRef} role={modal.type === 'alert' ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby="app-modal-title" aria-describedby="app-modal-message" style={{ background: modal.theme?.card || '#111', borderRadius: (modal.theme?.borderRadius ?? 12), padding: 18, color: modal.theme?.text || '#fff', boxShadow: '0 12px 40px rgba(0,0,0,0.6)' }}>
          <h2 id="app-modal-title" style={{ fontSize: 16, fontWeight: 700, marginBottom: 8, marginTop: 0 }}>{modal.title}</h2>
          <div id="app-modal-message" style={{ fontSize: 14, marginBottom: 12, color: getTextOpacity(modal.theme || {}, 0.85) }}>{modal.message}</div>

          {modal.type === 'prompt' && (
            <input
              data-autofocus
              aria-label={modal.title}
              defaultValue={modal.defaultValue}
              id="modal-prompt-input"
              style={{ width: '100%', padding: 10, borderRadius: (modal.theme?.borderRadius ?? 8), border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', color: '#fff', boxSizing: 'border-box', marginBottom: 12 }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  modal.resolve(e.target.value);
                  setModal(null);
                }
              }}
              onBlur={(e) => { /* keep focus behavior implicit */ }}
            />
          )}

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            {modal.type === 'confirm' && (
              <button
                onClick={() => { modal.resolve(false); setModal(null); }}
                style={{ padding: '8px 12px', borderRadius: (modal.theme?.borderRadius ?? 8), background: 'transparent', border: '1px solid rgba(255,255,255,0.08)', color: (modal.theme?.text || '#fff') }}
              >
                Cancel
              </button>
            )}
            {modal.type === 'prompt' && (
              <button
                onClick={() => { modal.resolve(null); setModal(null); }}
                style={{ padding: '8px 12px', borderRadius: (modal.theme?.borderRadius ?? 8), background: 'transparent', border: '1px solid rgba(255,255,255,0.08)', color: (modal.theme?.text || '#fff') }}
              >
                Cancel
              </button>
            )}
            <button
              onClick={() => {
                if (modal.type === 'alert') {
                  modal.resolve(true);
                  setModal(null);
                } else if (modal.type === 'confirm') {
                  modal.resolve(true);
                  setModal(null);
                } else if (modal.type === 'prompt') {
                  // find the prompt input by ID and return its value
                  const input = document.getElementById('modal-prompt-input');
                  const value = input ? input.value : modal.defaultValue;
                  modal.resolve(value);
                  setModal(null);
                }
              }}
              style={{ padding: '8px 12px', borderRadius: (modal.theme?.borderRadius ?? 8), background: modal.theme?.accent || '#3b82f6', border: 'none', color: '#000', fontWeight: 700 }}
            >
              {modal.type === 'alert' ? 'OK' : modal.type === 'confirm' ? 'Yes' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export const useModal = () => {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('useModal must be used within ModalProvider');
  return ctx;
};

export default ModalContext;
