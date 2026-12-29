import React, { useCallback, useEffect, useRef } from 'react';
import useDialogFocus, { getFocusableElements } from '../../hooks/useDialogFocus';

// Settings dropdown shell: positions the panel and closes it on outside clicks or Escape.
const SettingsMenu = ({ settingsView, setShowSettings, setSettingsView, children }) => {
  const closeMenu = useCallback(() => {
    setShowSettings(false);
    setSettingsView('main');
  }, [setShowSettings, setSettingsView]);
  const settingsPanelRef = useDialogFocus({ onClose: closeMenu });
  const isFirstViewRef = useRef(true);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (settingsPanelRef.current && !settingsPanelRef.current.contains(event.target)) {
        closeMenu();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [closeMenu, settingsPanelRef]);

  // Switching between sub-views unmounts the focused button; keep keyboard focus inside the menu
  useEffect(() => {
    if (isFirstViewRef.current) {
      isFirstViewRef.current = false;
      return;
    }
    const panel = settingsPanelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      (getFocusableElements(panel)[0] || panel).focus();
    }
  }, [settingsView, settingsPanelRef]);

  return (
    <div 
      ref={settingsPanelRef}
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className={`settings-menu-panel ff-settings ff-settings--${settingsView}`}
    >
      {children}
    </div>
  );
};

export default SettingsMenu;
