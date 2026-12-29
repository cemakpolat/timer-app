import React from 'react';
import { Check, Pencil, Trash2, Eye, Plus } from 'lucide-react';
import { SettingsBackButton } from './headerShared';
import { IconButton } from '../ui';
import '../../styles/ff-views.css';

const ThemesSettingsView = ({
  theme,
  themes,
  setTheme,
  onShowSettings,
  setSettingsView,
  setEditingTheme,
  setShowColorPicker,
  customBorderRadius,
  onOpenOpacityModal,
  onOpenBorderRadiusModal,
}) => {
  const isLocked = Boolean(theme.isDefault && theme.name === 'Midnight');
  const radius = customBorderRadius !== null && customBorderRadius !== undefined ? customBorderRadius : (theme.borderRadius || 10);

  return (
    <div className="ff-view">
      <div className="ff-settings__header">
        <SettingsBackButton theme={theme} onBack={() => setSettingsView('main')} />
        <div className="ff-settings__title ff-settings__title--inline">Themes</div>
      </div>

      <div className="ff-view__toolbar">
        <IconButton
          className="ff-icon-btn--boxed"
          label={isLocked ? 'Midnight theme cannot be edited' : 'Edit Current Theme'}
          disabled={isLocked}
          onClick={() => {
            if (!isLocked) {
              setEditingTheme(theme);
              setShowColorPicker(true);
            }
          }}
        >
          <Pencil size={18} strokeWidth={1.75} aria-hidden="true" />
        </IconButton>

        <IconButton
          className="ff-icon-btn--boxed"
          tone="danger"
          label={isLocked ? 'Midnight theme cannot be deleted' : 'Delete Current Theme'}
          disabled={isLocked}
          onClick={() => {
            if (!isLocked) {
              // Handle delete theme
            }
          }}
        >
          <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
        </IconButton>

        <IconButton className="ff-icon-btn--boxed" label="Adjust Theme Opacity" onClick={onOpenOpacityModal}>
          <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
        </IconButton>

        <IconButton className="ff-icon-btn--boxed" label="Adjust Border Radius" onClick={onOpenBorderRadiusModal}>
          <span className="ff-view-radius-dot" style={{ borderRadius: `${Math.min(radius, 7)}px` }} aria-hidden="true" />
        </IconButton>

        <div className="ff-view__spacer" />

        <IconButton
          className="ff-icon-btn--filled"
          label="Create New Theme"
          onClick={() => {
            setEditingTheme(null);
            setShowColorPicker(true);
          }}
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
        </IconButton>
      </div>

      <div className="ff-view__scroll">
        <div className="ff-option-grid ff-view__grid-2" role="group" aria-label="Themes">
          {themes.map(t => {
            const isActive = theme.name === t.name;
            return (
              <button
                key={t.name}
                type="button"
                className="ff-view-theme"
                aria-pressed={isActive}
                onClick={() => {
                  setTheme(t);
                  onShowSettings(); // Close settings
                  setSettingsView('main');
                }}
                // Preview colours come from the theme itself
                style={{ background: t.bg, color: t.text }}
              >
                {t.name}
                {isActive && (
                  <Check size={14} strokeWidth={2.25} aria-hidden="true" className="ff-view-theme__check" style={{ color: t.accent }} />
                )}
                {isActive && (
                  <span className="sr-only"> ✓</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ThemesSettingsView;
