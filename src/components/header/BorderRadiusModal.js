import React from 'react';
import useDialogFocus from '../../hooks/useDialogFocus';
import { getContrastColor } from '../../utils/colorContrast';

const BorderRadiusModal = ({ theme, getTextOpacity, customBorderRadius, setCustomBorderRadius, onClose }) => {
  const dialogRef = useDialogFocus({ onClose });

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        backdropFilter: 'blur(4px)'
      }}
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="border-radius-modal-title"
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
        <h2 id="border-radius-modal-title" style={{ margin: '0 0 20px 0', fontSize: 18, fontWeight: 600, color: theme.text }}>
          Border Radius
        </h2>

        <p style={{ fontSize: 13, color: getTextOpacity(theme, 0.6), marginBottom: 16 }}>
          Adjust the corner rounding of UI elements. Current: {customBorderRadius}px
        </p>

        {/* Border Radius Slider */}
        <div style={{ marginBottom: 24 }}>
          <input
            type="range"
            aria-label="Border radius"
            aria-valuetext={`${customBorderRadius ?? 12}px`}
            min="0"
            max="32"
            step="2"
            value={customBorderRadius ?? 12}
            onChange={(e) => setCustomBorderRadius(parseInt(e.target.value))}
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
            <span>0px</span>
            <span>16px</span>
            <span>32px</span>
          </div>
        </div>

        {/* Preset Buttons */}
        <div role="group" aria-label="Border radius presets" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 16 }}>
          {[
            { label: 'Sharp', value: 0 },
            { label: 'Medium', value: 12 },
            { label: 'Rounded', value: 24 }
          ].map(preset => (
            <button
              key={preset.label}
              aria-pressed={customBorderRadius === preset.value}
              onClick={() => setCustomBorderRadius(preset.value)}
              style={{
                background: customBorderRadius === preset.value ? theme.accent : 'rgba(255,255,255,0.05)',
                border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: '10px 12px',
                color: customBorderRadius === preset.value ? getContrastColor(theme.accent) : theme.text,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 500,
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                if (customBorderRadius !== preset.value) {
                  e.target.style.background = 'rgba(255,255,255,0.1)';
                }
              }}
              onMouseLeave={(e) => {
                if (customBorderRadius !== preset.value) {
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

export default BorderRadiusModal;
