import React from 'react';
import { getContrastColor, getTextOpacity } from '../../utils/colorContrast';
import useDialogFocus from '../../hooks/useDialogFocus';

export default function DeleteThemeModal({ theme, settings }) {
  const { setShowDeleteThemeModal, themeToDelete, setThemeToDelete, deleteTheme } = settings;
  const dialogRef = useDialogFocus({ onClose: () => setShowDeleteThemeModal(false) });

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.8)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000,
        padding: 20
      }}
      role="presentation"
      onClick={() => setShowDeleteThemeModal(false)}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-theme-title"
        style={{
          background: theme.card,
          borderRadius: theme.borderRadius,
          padding: '24px',
          maxWidth: 400,
          width: '100%',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div aria-hidden="true" style={{ fontSize: 28 }}>🗑️</div>
          <h2 id="delete-theme-title" style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Delete Theme?</h2>
        </div>
        <p style={{ color: getTextOpacity(theme, 0.7), marginBottom: 20, lineHeight: 1.5, fontSize: 14 }}>
          Are you sure you want to delete <strong style={{ color: theme.text }}>"{themeToDelete?.name}"</strong>? This action cannot be undone.
        </p>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={() => {
              setShowDeleteThemeModal(false);
              setThemeToDelete(null);
            }}
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.1)',
              border: 'none',
              borderRadius: theme.borderRadius,
              padding: '12px',
              color: theme.text,
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: 600,
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.15)'}
            onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}
          >
            Cancel
          </button>
          <button
            onClick={() => deleteTheme(themeToDelete)}
            style={{
              flex: 1,
              background: '#ef4444',
              border: 'none',
              borderRadius: theme.borderRadius,
              padding: '12px',
              color: getContrastColor('#ef4444'),
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: 600,
              transition: 'all 0.2s',
              boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)'
            }}
            onMouseEnter={(e) => e.target.style.transform = 'translateY(-1px)'}
            onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
          >
            Delete Theme
          </button>
        </div>
      </div>
    </div>
  );
}
