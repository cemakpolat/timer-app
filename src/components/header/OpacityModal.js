import React, { useCallback } from 'react';
import useDialogFocus from '../../hooks/useDialogFocus';
import { getContrastColor } from '../../utils/colorContrast';

const OpacityModal = ({ theme, getTextOpacity, themeOpacity, setThemeOpacity, onClose }) => {
  const normalizedThemeOpacity = Number.isFinite(Number(themeOpacity))
    ? Math.min(1, Math.max(0, Number(themeOpacity)))
    : 1;
  const dialogRef = useDialogFocus({ onClose });

  const handleThemeOpacityChange = useCallback((rawValue) => {
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) {
      setThemeOpacity(1);
      return;
    }

    const normalized = parsed > 1 ? parsed / 100 : parsed;
    setThemeOpacity(Math.min(1, Math.max(0, normalized)));
  }, [setThemeOpacity]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000
      }}
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="opacity-modal-title"
        style={{
          background: theme.card,
          borderRadius: theme.borderRadius,
          padding: 24,
          minWidth: 300,
          boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
          border: `1px solid rgba(255,255,255,0.1)`
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="opacity-modal-title" style={{ margin: '0 0 20px 0', fontSize: 18, fontWeight: 600, color: theme.text }}>
          Theme Opacity
        </h2>

        <p style={{ fontSize: 13, color: getTextOpacity(theme, 0.6), marginBottom: 16 }}>
          Adjust element visibility. 100% means fully visible. Current: {Math.round(normalizedThemeOpacity * 100)}%
        </p>

        {/* Opacity Slider */}
        <div style={{ marginBottom: 24 }}>
          <input
            type="range"
            aria-label="Theme opacity"
            aria-valuetext={`${Math.round(normalizedThemeOpacity * 100)}%`}
            min="0"
            max="100"
            step="5"
            value={Math.round(normalizedThemeOpacity * 100)}
            onChange={(e) => handleThemeOpacityChange(e.target.value)}
            style={{
              width: '100%',
              height: 6,
              borderRadius: theme.borderRadius,
              background: getTextOpacity(theme, 0.2),
              outline: 'none',
              cursor: 'pointer',
              accentColor: theme.accent
            }}
          />
          <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 11, color: getTextOpacity(theme, 0.5) }}>
            <span>Hidden</span>
            <span>50%</span>
            <span>Visible</span>
          </div>
        </div>

        {/* Preset Buttons */}
        <div role="group" aria-label="Opacity presets" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 16 }}>
          {[
            { label: 'Low', value: 0.5 },
            { label: 'Medium', value: 0.75 },
            { label: 'Full', value: 1 }
          ].map(preset => (
            <button
              key={preset.label}
              aria-pressed={Math.abs(normalizedThemeOpacity - preset.value) < 0.01}
              onClick={() => setThemeOpacity(Math.min(1, Math.max(0, preset.value)))}
              style={{
                background: Math.abs(normalizedThemeOpacity - preset.value) < 0.01 ? theme.accent : 'rgba(255,255,255,0.05)',
                border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: '10px 12px',
                color: Math.abs(normalizedThemeOpacity - preset.value) < 0.01 ? getContrastColor(theme.accent) : theme.text,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 500,
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                if (Math.abs(normalizedThemeOpacity - preset.value) >= 0.01) {
                  e.target.style.background = 'rgba(255,255,255,0.1)';
                }
              }}
              onMouseLeave={(e) => {
                if (Math.abs(normalizedThemeOpacity - preset.value) >= 0.01) {
                  e.target.style.background = 'rgba(255,255,255,0.05)';
                }
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            width: '100%',
            background: theme.accent,
            border: 'none',
            borderRadius: theme.borderRadius,
            padding: '12px 16px',
            color: getContrastColor(theme.accent),
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 600,
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => e.target.style.opacity = '0.8'}
          onMouseLeave={(e) => e.target.style.opacity = '1'}
        >
          Close
        </button>
      </div>
    </div>
  );
};

export default OpacityModal;
