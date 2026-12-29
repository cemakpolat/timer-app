import React, { useEffect, useRef } from 'react';

// Settings dropdown shell: positions the panel and closes it on outside clicks.
const SettingsMenu = ({ theme, settingsView, setShowSettings, setSettingsView, children }) => {
  const settingsPanelRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (settingsPanelRef.current && !settingsPanelRef.current.contains(event.target)) {
        setShowSettings(false);
        setSettingsView('main');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [setShowSettings, setSettingsView]);

  return (
    <div 
      ref={settingsPanelRef}
      style={{
        position: 'absolute',
        top: 50,
        right: 0,
        background: theme.card,
        border: `1px solid rgba(255,255,255,0.1)`,
        borderRadius: theme.borderRadius,
        padding: settingsView === 'main' ? 4 : 8,
        minWidth: settingsView === 'main' ? 'auto' : 200,
        width: settingsView === 'backgroundImages' ? '360px' : 'auto',
        maxWidth: 'calc(100vw - 24px)',
        maxHeight: settingsView === 'backgroundImages' ? 'calc(100vh - 84px)' : 'none',
        boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        gap: settingsView === 'main' ? 2 : 4,
        overflowY: settingsView === 'backgroundImages' ? 'auto' : 'visible',
        overflowX: 'hidden',
        boxSizing: 'border-box',
      }}
    >
      {children}
    </div>
  );
};

export default SettingsMenu;
