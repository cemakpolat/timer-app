import { useEffect, useRef, useState } from 'react';
import useThemeManager from '../../hooks/useThemeManager';
import useSettings from '../../hooks/useSettings';
import { DEFAULT_THEMES } from './defaults';

/**
 * Theme management, sound/weather preferences and the settings/info modal flags.
 */
export default function useAppSettings() {
  const themeManager = useThemeManager(DEFAULT_THEMES);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showWorldClocks, setShowWorldClocks] = useState(false);

  // Settings states
  const [showSettings, setShowSettings] = useState(false);
  const [showClearCacheModal, setShowClearCacheModal] = useState(false);
  const [settingsView, setSettingsView] = useState('main'); // 'main', 'themes', 'weather', 'sound', 'animations'
  const [editingWeather, setEditingWeather] = useState(null);

  // Ref for settings panel to handle click outside
  const settingsPanelRef = useRef(null);

  const soundSettings = useSettings();

  // Handle clicks outside settings panel to close it
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showSettings && settingsPanelRef.current && !settingsPanelRef.current.contains(event.target)) {
        setShowSettings(false);
      }
    };

    if (showSettings) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showSettings]);

  return {
    ...themeManager,
    ...soundSettings,
    showFeedbackModal,
    setShowFeedbackModal,
    showInfoModal,
    setShowInfoModal,
    showWorldClocks,
    setShowWorldClocks,
    showSettings,
    setShowSettings,
    showClearCacheModal,
    setShowClearCacheModal,
    settingsView,
    setSettingsView,
    editingWeather,
    setEditingWeather,
    settingsPanelRef,
  };
}
