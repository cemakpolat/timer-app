import React from 'react';
import { getContrastColor, getTextOpacity } from '../../utils/colorContrast';

export default function TimeCapsuleNotification({ theme, capsule, onClose }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10001 }}>
      <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 48, maxWidth: 500, width: '90%', textAlign: 'center' }}>
        <div style={{ fontSize: 64, marginBottom: 16 }}>📬</div>
        <h2 style={{ fontSize: 28, fontWeight: 700, marginBottom: 16, margin: 0 }}>
          Time Capsule Opened!
        </h2>
        <p style={{ fontSize: 16, color: getTextOpacity(theme, 0.7), marginBottom: 32 }}>
          A message from your past self, {Math.floor((Date.now() - capsule.createdAt) / (1000 * 60 * 60 * 24))} days ago:
        </p>
        <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius, padding: 15, marginBottom: 32, fontSize: 16, lineHeight: 1.6, fontStyle: 'italic' }}>
          "{capsule.message}"
        </div>
        <button
          onClick={onClose}
          style={{ width: '100%', background: theme.accent, border: 'none', borderRadius: theme.borderRadius, padding: 15, color: getContrastColor(theme.accent), cursor: 'pointer', fontSize: 16, fontWeight: 600 }}
        >
          Close
        </button>
      </div>
    </div>
  );
}
