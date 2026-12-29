import React from 'react';
import { getContrastColor, getTextOpacity } from '../../utils/colorContrast';
import useDialogFocus from '../../hooks/useDialogFocus';

export default function ClearCacheModal({ theme, onClose, onConfirm }) {
  const dialogRef = useDialogFocus({ onClose });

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
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="clear-cache-title"
        style={{
          background: theme.card,
          borderRadius: theme.borderRadius,
          padding: 32,
          width: '90%',
          maxWidth: 450,
          border: '1px solid rgba(255,255,255,0.1)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div aria-hidden="true" style={{ fontSize: 32 }}>⚠️</div>
          <h2 id="clear-cache-title" style={{ margin: 0, fontSize: 20, fontWeight: 600, color: theme.text }}>
            Clear All Cache?
          </h2>
        </div>
        <p style={{ color: getTextOpacity(theme, 0.7), marginBottom: 24, lineHeight: 1.6 }}>
          This action will permanently delete all your data, including:
        </p>
        <ul style={{ color: getTextOpacity(theme, 0.6), marginBottom: 24, marginLeft: 20, lineHeight: 1.8 }}>
          <li>All saved timers</li>
          <li>Timer history</li>
          <li>Custom themes</li>
          <li>Achievements and statistics</li>
          <li>All settings</li>
        </ul>
        <p style={{ color: getTextOpacity(theme, 0.7), marginBottom: 24, fontWeight: 500 }}>
          The app will reset to its initial state. This action cannot be undone.
        </p>
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.1)',
              border: 'none',
              borderRadius: theme.borderRadius,
              padding: 14,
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
            onClick={onConfirm}
            style={{
              flex: 1,
              background: '#ef4444',
              border: 'none',
              borderRadius: theme.borderRadius,
              padding: 14,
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
            Clear Everything
          </button>
        </div>
      </div>
    </div>
  );
}
