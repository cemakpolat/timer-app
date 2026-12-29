import React from 'react';
import { getContrastColor } from '../../utils/colorContrast';

export function ShareLinkModal({ theme, shareLink, onClose }) {
  return <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={onClose}><div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 15, maxWidth: 500, width: '90%' }} onClick={(e) => e.stopPropagation()}><h3 style={{ margin: 0, marginBottom: 16 }}>Link Copied! 🎉</h3><div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius, padding: 12, marginBottom: 24, wordBreak: 'break-all', fontSize: 13 }}>{shareLink}</div><button onClick={onClose} style={{ width: '100%', background: theme.accent, border: 'none', borderRadius: theme.borderRadius, padding: 16, color: getContrastColor(theme.accent), cursor: 'pointer' }}>Close</button></div></div>;
}

export function DeleteTimerModal({ theme, timerName, onClose, onConfirm }) {
  return <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={onClose}><div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 15, maxWidth: 400, width: '90%' }} onClick={(e) => e.stopPropagation()}><h3 style={{ margin: 0, marginBottom: 16 }}>Delete "{timerName}"?</h3><div style={{ display: 'flex', gap: 12 }}><button onClick={onClose} style={{ flex: 1, background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: theme.borderRadius, padding: 16, color: theme.text, cursor: 'pointer' }}>Cancel</button><button onClick={onConfirm} style={{ flex: 1, background: '#ef4444', border: 'none', borderRadius: theme.borderRadius, padding: 16, color: 'white', cursor: 'pointer' }}>Delete</button></div></div></div>;
}
