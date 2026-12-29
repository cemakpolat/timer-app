import React, { useEffect, useState } from 'react';
import { Palette, Volume2, VolumeX, Cloud, Image as ImageIcon, Clock, Maximize, Minimize, Settings, Bell, BellRing } from 'lucide-react';
import { subtleHoverHandlers } from './headerShared';

const menuItemStyle = (theme) => ({
  background: 'rgba(255,255,255,0.05)',
  border: 'none',
  borderRadius: theme.borderRadius,
  padding: '12px 16px',
  color: theme.text,
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 500,
  textAlign: 'center',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  transition: 'all 0.2s',
  minWidth: '50px',
  minHeight: '50px'
});

const MenuItem = ({ theme, onClick, title, children }) => (
  <button
    onClick={onClick}
    style={menuItemStyle(theme)}
    {...subtleHoverHandlers}
    title={title}
    aria-label={title}
  >
    {children}
  </button>
);

const SettingsMainMenu = ({ theme, setSettingsView, alarmVolume, breakReminderSettings }) => {
  const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
      setIsFullscreen(!!document.fullscreenElement);
    } catch (err) {
      console.warn('Fullscreen toggle failed', err);
    }
  };

  return (
    <>
      <MenuItem theme={theme} onClick={() => setSettingsView('themes')} title="Themes">
        <Palette size={18} />
      </MenuItem>

      <MenuItem theme={theme} onClick={() => setSettingsView('sound')} title="Sound Settings">
        {alarmVolume > 0 ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </MenuItem>

      <MenuItem theme={theme} onClick={() => setSettingsView('weather')} title="Scenes">
        <Cloud size={18} />
      </MenuItem>

      <MenuItem theme={theme} onClick={() => setSettingsView('backgroundImages')} title="Background Images">
        <ImageIcon size={18} />
      </MenuItem>

      <MenuItem theme={theme} onClick={() => setSettingsView('timerVisualization')} title="Timer Visualization">
        <Clock size={18} />
      </MenuItem>

      <MenuItem
        theme={theme}
        onClick={() => toggleFullscreen()}
        title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
      >
        {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
      </MenuItem>

      <MenuItem theme={theme} onClick={() => setSettingsView('data')} title="Data & Backup">
        <Settings size={18} />
      </MenuItem>

      <button
        onClick={() => setSettingsView('breakReminders')}
        style={{
          ...menuItemStyle(theme),
          background: breakReminderSettings?.enabled ? `${theme.accent}20` : 'rgba(255,255,255,0.05)',
          color: breakReminderSettings?.enabled ? theme.accent : theme.text,
          position: 'relative',
        }}
        onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}
        onMouseLeave={(e) => e.target.style.background = breakReminderSettings?.enabled ? `${theme.accent}20` : 'rgba(255,255,255,0.05)'}
        title="Break Reminders"
        aria-label="Break Reminders"
      >
        {breakReminderSettings?.enabled ? <BellRing size={18} /> : <Bell size={18} />}
      </button>
    </>
  );
};

export default SettingsMainMenu;
