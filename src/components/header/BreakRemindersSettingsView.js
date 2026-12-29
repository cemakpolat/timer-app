import React from 'react';
import { ChevronLeft, BellRing, BellOff, Clock } from 'lucide-react';
import { getContrastColor } from '../../utils/colorContrast';

const BreakRemindersSettingsView = ({
  theme,
  getTextOpacity,
  setSettingsView,
  breakReminderSettings,
  updateBreakReminderSettings,
  toggleBreakReminders,
  toggleBreakReminder,
  setBreakReminderInterval,
  notificationsGranted,
  requestNotificationPermission,
  BREAK_REMINDERS,
}) => (
  <div style={{ minWidth: 260 }}>
    {/* Back */}
    <div style={{ display: 'flex', gap: 6, marginBottom: 10, alignItems: 'center' }}>
      <button
        onClick={() => setSettingsView('main')}
        style={{ background: 'rgba(255,255,255,0.05)', border: 'none', borderRadius: theme.borderRadius, padding: '8px 10px', color: theme.text, cursor: 'pointer', fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <ChevronLeft size={15} />
      </button>
      <span style={{ fontSize: 13, fontWeight: 600, color: theme.text, flex: 1 }}>Break Reminders</span>
      {/* Master toggle */}
      <button
        onClick={toggleBreakReminders}
        style={{
          background: breakReminderSettings?.enabled ? theme.accent : 'rgba(255,255,255,0.08)',
          border: 'none',
          borderRadius: theme.borderRadius,
          padding: '6px 12px',
          color: breakReminderSettings?.enabled ? getContrastColor(theme.accent) : getTextOpacity(theme, 0.7),
          cursor: 'pointer',
          fontSize: 11,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          transition: 'all 0.2s',
        }}
      >
        {breakReminderSettings?.enabled ? <BellRing size={13} /> : <BellOff size={13} />}
        {breakReminderSettings?.enabled ? 'ON' : 'OFF'}
      </button>
    </div>

    {/* Notification permission prompt */}
    {!notificationsGranted && breakReminderSettings?.enabled && (
      <div style={{ background: `${theme.accent}18`, border: `1px solid ${theme.accent}40`, borderRadius: theme.borderRadius, padding: '8px 10px', marginBottom: 10, fontSize: 11, color: theme.text, lineHeight: 1.45 }}>
        <div style={{ fontWeight: 600, marginBottom: 3 }}>Enable browser notifications for reminders</div>
        <div style={{ color: getTextOpacity(theme, 0.65), marginBottom: 6 }}>Without permission, reminders appear as in-app banners only.</div>
        <button
          onClick={requestNotificationPermission}
          style={{ background: theme.accent, border: 'none', borderRadius: theme.borderRadius, padding: '5px 10px', color: getContrastColor(theme.accent), cursor: 'pointer', fontSize: 11, fontWeight: 600 }}
        >
          Allow notifications
        </button>
      </div>
    )}

    {/* Suppress during timer toggle */}
    {breakReminderSettings?.enabled && (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, padding: '6px 2px' }}>
        <span style={{ fontSize: 11, color: getTextOpacity(theme, 0.65) }}>Pause during active timer</span>
        <button
          onClick={() => updateBreakReminderSettings({ suppressDuringTimer: !breakReminderSettings.suppressDuringTimer })}
          style={{
            background: breakReminderSettings.suppressDuringTimer ? theme.accent : 'rgba(255,255,255,0.1)',
            border: 'none',
            borderRadius: 20,
            width: 40,
            height: 22,
            cursor: 'pointer',
            position: 'relative',
            transition: 'all 0.2s',
            flexShrink: 0,
          }}
        >
          <span style={{
            position: 'absolute',
            top: 3, left: breakReminderSettings.suppressDuringTimer ? 20 : 3,
            width: 16, height: 16,
            borderRadius: '50%',
            background: '#fff',
            transition: 'left 0.2s',
          }} />
        </button>
      </div>
    )}

    {/* Reminder list */}
    {breakReminderSettings?.enabled && (BREAK_REMINDERS || []).map(def => {
      const cfg = breakReminderSettings.reminders?.find(r => r.id === def.id);
      if (!cfg) return null;
      const categories = { eyes: '#06b6d4', posture: '#8b5cf6', health: '#10b981', movement: '#f59e0b', mental: '#ec4899' };
      const catColor = categories[def.category] || theme.accent;
      return (
        <div key={def.id} style={{
          background: cfg.active ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)',
          border: `1px solid ${cfg.active ? catColor + '40' : 'transparent'}`,
          borderRadius: theme.borderRadius,
          padding: '9px 10px',
          marginBottom: 6,
          opacity: cfg.active ? 1 : 0.5,
          transition: 'all 0.2s',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: cfg.active ? 7 : 0 }}>
            <span style={{ fontSize: 16, flexShrink: 0 }}>{def.icon}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: theme.text, lineHeight: 1.2 }}>{def.label}</div>
              <div style={{ fontSize: 10, color: getTextOpacity(theme, 0.5), lineHeight: 1.3, marginTop: 1 }}>{def.description}</div>
            </div>
            <button
              onClick={() => toggleBreakReminder(def.id)}
              style={{
                background: cfg.active ? catColor : 'rgba(255,255,255,0.1)',
                border: 'none',
                borderRadius: 12,
                width: 36,
                height: 20,
                cursor: 'pointer',
                position: 'relative',
                transition: 'all 0.2s',
                flexShrink: 0,
              }}
            >
              <span style={{
                position: 'absolute',
                top: 2, left: cfg.active ? 18 : 2,
                width: 16, height: 16,
                borderRadius: '50%',
                background: '#fff',
                transition: 'left 0.2s',
              }} />
            </button>
          </div>
          {cfg.active && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={11} style={{ color: getTextOpacity(theme, 0.45), flexShrink: 0 }} />
              <span style={{ fontSize: 10, color: getTextOpacity(theme, 0.5), flexShrink: 0 }}>Every</span>
              <input
                type="range"
                min={5}
                max={120}
                step={5}
                value={cfg.intervalMin ?? 30}
                onChange={(e) => setBreakReminderInterval(def.id, parseInt(e.target.value, 10))}
                style={{ flex: 1, accentColor: catColor, cursor: 'pointer' }}
              />
              <span style={{ fontSize: 11, fontWeight: 600, color: catColor, minWidth: 34, textAlign: 'right' }}>
                {cfg.intervalMin ?? 30}m
              </span>
            </div>
          )}
        </div>
      );
    })}

    {!breakReminderSettings?.enabled && (
      <div style={{ textAlign: 'center', padding: '18px 0', color: getTextOpacity(theme, 0.35), fontSize: 12, lineHeight: 1.5 }}>
        Enable reminders to protect your<br />eyes, posture, and focus.
      </div>
    )}
  </div>
);

export default BreakRemindersSettingsView;
