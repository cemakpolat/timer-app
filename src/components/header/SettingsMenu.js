import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import useDialogFocus, { getFocusableElements } from '../../hooks/useDialogFocus';

const SettingsMenu = ({ settingsView, triggerRef, onClose, children }) => {
  const settingsPanelRef = useDialogFocus({ onClose });
  const bodyRef = useRef(null);
  const isFirstViewRef = useRef(true);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (settingsPanelRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return;
      onClose();
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onClose, settingsPanelRef, triggerRef]);

  // Switching between sub-views unmounts the focused button; keep keyboard focus inside the menu
  useEffect(() => {
    if (isFirstViewRef.current) {
      isFirstViewRef.current = false;
      return;
    }
    const body = bodyRef.current;
    const panel = settingsPanelRef.current;
    if (!body || !panel) return;
    body.scrollTop = 0;
    if (!panel.contains(document.activeElement)) {
      (getFocusableElements(body)[0] || panel).focus();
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
      <div className="ff-settings__topbar">
        <div className="ff-settings__title">Settings</div>
        <button type="button" className="ff-icon-btn ff-settings__close" onClick={onClose} aria-label="Close Settings" title="Close Settings">
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <div ref={bodyRef} className="ff-settings__body">{children}</div>
    </div>
  );
};

export default SettingsMenu;
