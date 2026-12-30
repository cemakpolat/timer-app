import React, { useEffect, useState } from 'react';
import { Palette, Volume2, VolumeX, Cloud, Image as ImageIcon, Clock, Maximize, Minimize, Settings, Bell, BellRing, Sparkles, ChevronRight, Bot, MessageSquareHeart } from 'lucide-react';
import { useDesign } from '../../design/DesignContext';

const MenuItem = ({ onClick, title, icon, active = false, chevron = true }) => (
  <button type="button" className="ff-menu__item ff-settings__item" onClick={onClick} aria-pressed={active || undefined}>
    <span className="ff-settings__icon" aria-hidden="true">{icon}</span>
    <span className="ff-settings__text">{title}</span>
    {chevron && <ChevronRight size={16} aria-hidden="true" className="ff-settings__chevron" />}
  </button>
);

const SettingsMainMenu = ({ setSettingsView, alarmVolume, breakReminderSettings, onShowInfo, onShowFeedback }) => {
  const { label } = useDesign();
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
      <div className="ff-settings__title">Settings</div>
      <MenuItem onClick={() => setSettingsView('design')} title="Design" icon={<Sparkles size={18} />} />
      <MenuItem onClick={() => setSettingsView('themes')} title="Themes" icon={<Palette size={18} />} />
      <MenuItem onClick={() => setSettingsView('timerVisualization')} title="Timer Visualization" icon={<Clock size={18} />} />
      <MenuItem onClick={() => setSettingsView('backgroundImages')} title="Background Images" icon={<ImageIcon size={18} />} />
      <MenuItem onClick={() => setSettingsView('weather')} title="Scenes" icon={<Cloud size={18} />} />
      <div className="ff-settings__divider" role="separator" />
      <MenuItem
        onClick={() => setSettingsView('sound')}
        title="Sound Settings"
        icon={alarmVolume > 0 ? <Volume2 size={18} /> : <VolumeX size={18} />}
      />
      <MenuItem
        onClick={() => setSettingsView('breakReminders')}
        title="Break Reminders"
        active={!!breakReminderSettings?.enabled}
        icon={breakReminderSettings?.enabled ? <BellRing size={18} /> : <Bell size={18} />}
      />
      <MenuItem onClick={() => setSettingsView('assistant')} title="AI Assistant" icon={<Bot size={18} />} />
      <MenuItem onClick={() => setSettingsView('data')} title="Data & Backup" icon={<Settings size={18} />} />
      <MenuItem
        onClick={() => toggleFullscreen()}
        title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
        icon={isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
        chevron={false}
      />
      <div className="ff-settings__divider" role="separator" />
      <MenuItem onClick={onShowInfo} title={label('action.info')} icon={<Sparkles size={18} />} />
      <MenuItem onClick={onShowFeedback} title={label('action.feedback')} icon={<MessageSquareHeart size={18} />} />
    </>
  );
};

export default SettingsMainMenu;
