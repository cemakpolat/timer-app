import React from 'react';
import { getContrastColor } from '../../utils/colorContrast';

export default function BreakReminderBanner({ effectiveTheme, breakReminders }) {
  const { pendingReminder, resetReminder, dismissReminder } = breakReminders;

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0,
      zIndex: 10002,
      background: `linear-gradient(135deg, ${effectiveTheme.card}f5, ${effectiveTheme.card}ee)`,
      backdropFilter: 'blur(16px)',
      borderBottom: `2px solid ${effectiveTheme.accent}60`,
      padding: '14px 20px',
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
      animation: 'slideDown 0.3s ease-out',
    }}>
      <span style={{ fontSize: 26, flexShrink: 0 }}>{pendingReminder.icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: effectiveTheme.text, marginBottom: 2 }}>
          {pendingReminder.label}
        </div>
        <div style={{ fontSize: 12, color: `${effectiveTheme.text}cc`, lineHeight: 1.4 }}>
          {pendingReminder.description}
        </div>
        {pendingReminder.tip && (
          <div style={{ fontSize: 11, color: effectiveTheme.accent, marginTop: 3, fontStyle: 'italic' }}>
            💡 {pendingReminder.tip}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
        <button
          onClick={() => { resetReminder(pendingReminder.id); }}
          style={{
            background: effectiveTheme.accent,
            border: 'none',
            borderRadius: effectiveTheme.borderRadius,
            padding: '7px 12px',
            color: getContrastColor(effectiveTheme.accent),
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          ✓ Done
        </button>
        <button
          onClick={dismissReminder}
          style={{
            background: 'rgba(255,255,255,0.08)',
            border: 'none',
            borderRadius: effectiveTheme.borderRadius,
            padding: '7px 10px',
            color: `${effectiveTheme.text}99`,
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 500,
          }}
        >
          Later
        </button>
      </div>
    </div>
  );
}
