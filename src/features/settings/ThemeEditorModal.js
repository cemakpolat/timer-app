import React from 'react';
import { getContrastColor, getTextOpacity } from '../../utils/colorContrast';

export default function ThemeEditorModal({ theme, settings }) {
  const {
    setShowColorPicker,
    editingTheme,
    setEditingTheme,
    newThemeName,
    setNewThemeName,
    newThemeBg,
    setNewThemeBg,
    newThemeCard,
    setNewThemeCard,
    newThemeAccent,
    setNewThemeAccent,
    newThemeText,
    setNewThemeText,
    saveCustomTheme,
  } = settings;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.8)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000,
        padding: 20
      }}
      onClick={() => {
        setShowColorPicker(false);
        setEditingTheme(null);
      }}
    >
      <div
        style={{
          background: theme.card,
          borderRadius: theme.borderRadius,
          padding: '24px 20px',
          maxWidth: 500,
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ margin: 0, marginBottom: 20, fontSize: 18, fontWeight: 700 }}>
          {editingTheme ? '✏️ Edit Theme' : '🎨 Create Custom Theme'}
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Theme Name */}
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500, color: theme.text, opacity: 0.8 }}>
              Theme Name
            </label>
            <input
              type="text"
              value={newThemeName}
              onChange={(e) => setNewThemeName(e.target.value)}
              placeholder="Enter theme name..."
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.05)',
                border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: 12,
                color: theme.text,
                fontSize: 14
              }}
            />
          </div>

          {/* Color Pickers */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontSize: 12, fontWeight: 500, color: theme.text }}>
                Background
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="color"
                  value={newThemeBg}
                  onChange={(e) => setNewThemeBg(e.target.value)}
                  style={{
                    width: 100,
                    height: 40,
                    border: 'none',
                    borderRadius: theme.borderRadius,
                    cursor: 'pointer'
                  }}
                />
                <input
                  type="text"
                  value={newThemeBg}
                  onChange={(e) => setNewThemeBg(e.target.value)}
                  style={{
                    flex: 1,
                    background: 'rgba(255,255,255,0.05)',
                    border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                    borderRadius: theme.borderRadius,
                    padding: '6px 8px',
                    color: theme.text,
                    fontSize: 12,
                    fontFamily: 'monospace'
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 8, fontSize: 12, fontWeight: 500, color: theme.text }}>
                Card
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="color"
                  value={newThemeCard}
                  onChange={(e) => setNewThemeCard(e.target.value)}
                  style={{
                    width: 100,
                    height: 40,
                    border: 'none',
                    borderRadius: theme.borderRadius,
                    cursor: 'pointer'
                  }}
                />
                <input
                  type="text"
                  value={newThemeCard}
                  onChange={(e) => setNewThemeCard(e.target.value)}
                  style={{
                    flex: 1,
                    background: 'rgba(255,255,255,0.05)',
                    border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                    borderRadius: theme.borderRadius,
                    padding: '6px 8px',
                    color: theme.text,
                    fontSize: 12,
                    fontFamily: 'monospace'
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 8, fontSize: 12, fontWeight: 500, color: theme.text }}>
                Accent
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="color"
                  value={newThemeAccent}
                  onChange={(e) => setNewThemeAccent(e.target.value)}
                  style={{
                    width: 50,
                    height: 32,
                    border: 'none',
                    borderRadius: theme.borderRadius,
                    cursor: 'pointer'
                  }}
                />
                <input
                  type="text"
                  value={newThemeAccent}
                  onChange={(e) => setNewThemeAccent(e.target.value)}
                  style={{
                    flex: 1,
                    background: 'rgba(255,255,255,0.05)',
                    border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                    borderRadius: theme.borderRadius,
                    padding: '6px 8px',
                    color: theme.text,
                    fontSize: 12,
                    fontFamily: 'monospace'
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 8, fontSize: 12, fontWeight: 500, color: theme.text }}>
                Text
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="color"
                  value={newThemeText}
                  onChange={(e) => setNewThemeText(e.target.value)}
                  style={{
                    width: 100,
                    height: 40,
                    border: 'none',
                    borderRadius: theme.borderRadius,
                    cursor: 'pointer'
                  }}
                />
                <input
                  type="text"
                  value={newThemeText}
                  onChange={(e) => setNewThemeText(e.target.value)}
                  style={{
                    flex: 1,
                    background: 'rgba(255,255,255,0.05)',
                    border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                    borderRadius: theme.borderRadius,
                    padding: '6px 8px',
                    color: theme.text,
                    fontSize: 12,
                    fontFamily: 'monospace'
                  }}
                />
              </div>
            </div>
          </div>

          {/* Preview */}
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 600, color: theme.text }}>
              Preview
            </label>
            <div
              style={{
                background: newThemeBg,
                border: `2px solid ${newThemeAccent}`,
                borderRadius: theme.borderRadius,
                padding: 16,
                minHeight: 60,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <div
                style={{
                  background: newThemeCard,
                  color: newThemeText,
                  padding: '8px 16px',
                  borderRadius: theme.borderRadius,
                  fontSize: 14,
                  fontWeight: 600
                }}
              >
                Sample Text
              </div>
            </div>
          </div>

          {/* Buttons */}
          <div style={{ display: 'flex', flexDirection: window.innerWidth < 400 ? 'column' : 'row', gap: 10, marginTop: 8 }}>
            <button
              onClick={() => {
                setShowColorPicker(false);
                setEditingTheme(null);
              }}
              style={{
                flex: 1,
                background: 'rgba(255,255,255,0.1)',
                border: 'none',
                borderRadius: theme.borderRadius,
                padding: '14px',
                color: theme.text,
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 600
              }}
            >
              Cancel
            </button>
            <button
              onClick={saveCustomTheme}
              disabled={!newThemeName.trim()}
              style={{
                flex: 1,
                background: newThemeName.trim() ? newThemeAccent : 'rgba(255,255,255,0.1)',
                border: 'none',
                borderRadius: theme.borderRadius,
                padding: '14px',
                color: newThemeName.trim() ? getContrastColor(newThemeAccent) : theme.text,
                cursor: newThemeName.trim() ? 'pointer' : 'not-allowed',
                fontSize: 14,
                fontWeight: 600,
                opacity: newThemeName.trim() ? 1 : 0.5
              }}
            >
              {editingTheme ? 'Update Theme' : 'Save Theme'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
