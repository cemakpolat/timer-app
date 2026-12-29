import React from 'react';
import { Edit, Trash2, Eye, Plus } from 'lucide-react';
import { SettingsBackButton, settingsToolbarButtonStyle, subtleHoverHandlers } from './headerShared';

const ThemesSettingsView = ({
  theme,
  themes,
  setTheme,
  getTextOpacity,
  onShowSettings,
  setSettingsView,
  setEditingTheme,
  setShowColorPicker,
  customBorderRadius,
  onOpenOpacityModal,
  onOpenBorderRadiusModal,
}) => (
  <>
    {/* Header with Back, Edit, Delete, Add icons */}
    <div style={{ display: 'flex', gap: 6, marginBottom: 8, alignItems: 'center' }}>
      <SettingsBackButton theme={theme} onBack={() => setSettingsView('main')} />

      {/* Edit Icon */}
      <button
        onClick={() => {
          if (!theme.isDefault || theme.name !== 'Midnight') {
            setEditingTheme(theme);
            setShowColorPicker(true);
          }
        }}
        disabled={theme.isDefault && theme.name === 'Midnight'}
        style={{
          background: 'rgba(255,255,255,0.05)',
          border: 'none',
          borderRadius: theme.borderRadius,
          padding: '8px 10px',
          color: theme.isDefault && theme.name === 'Midnight' ? 'rgba(255,255,255,0.3)' : theme.text,
          cursor: theme.isDefault && theme.name === 'Midnight' ? 'not-allowed' : 'pointer',
          fontSize: 13,
          fontWeight: 500,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s',
          minWidth: '40px',
          minHeight: '40px',
          opacity: theme.isDefault && theme.name === 'Midnight' ? 0.5 : 1
        }}
        onMouseEnter={(e) => { if (!(theme.isDefault && theme.name === 'Midnight')) e.target.style.background = 'rgba(255,255,255,0.1)' }}
        onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.05)'}
        title={theme.isDefault && theme.name === 'Midnight' ? 'Midnight theme cannot be edited' : 'Edit Current Theme'}
      >
        <Edit size={18} />
      </button>

      {/* Delete Icon */}
      <button
        onClick={() => {
          if (!(theme.isDefault && theme.name === 'Midnight')) {
            // Handle delete theme
          }
        }}
        disabled={theme.isDefault && theme.name === 'Midnight'}
        style={{
          background: (theme.isDefault && theme.name === 'Midnight') ? 'rgba(255,255,255,0.05)' : 'rgba(255, 0, 0, 0.1)',
          border: 'none',
          borderRadius: theme.borderRadius,
          padding: '8px 10px',
          color: (theme.isDefault && theme.name === 'Midnight') ? getTextOpacity(theme, 0.3) : '#ff4444',
          cursor: (theme.isDefault && theme.name === 'Midnight') ? 'not-allowed' : 'pointer',
          fontSize: 13,
          fontWeight: 500,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s',
          minWidth: '40px',
          minHeight: '40px',
          opacity: (theme.isDefault && theme.name === 'Midnight') ? 0.5 : 1
        }}
        onMouseEnter={(e) => { if (!(theme.isDefault && theme.name === 'Midnight')) e.target.style.background = 'rgba(255, 0, 0, 0.2)' }}
        onMouseLeave={(e) => { if (!(theme.isDefault && theme.name === 'Midnight')) e.target.style.background = 'rgba(255, 0, 0, 0.1)' }}
        title={(theme.isDefault && theme.name === 'Midnight') ? 'Midnight theme cannot be deleted' : 'Delete Current Theme'}
      >
        <Trash2 size={18} />
      </button>

      {/* Opacity Control Button */}
      <button
        onClick={onOpenOpacityModal}
        style={settingsToolbarButtonStyle(theme)}
        {...subtleHoverHandlers}
        title="Adjust Theme Opacity"
      >
        <Eye size={18} />
      </button>

      {/* Border Radius Control Button */}
      <button
        onClick={onOpenBorderRadiusModal}
        style={settingsToolbarButtonStyle(theme)}
        {...subtleHoverHandlers}
        title="Adjust Border Radius"
      >
        <div style={{
          width: 12,
          height: 12,
          borderRadius: customBorderRadius !== null ? `${customBorderRadius}px` : `${theme.borderRadius || 10}px`,
          background: theme.accent,
          border: '1px solid rgba(255,255,255,0.3)'
        }} />
      </button>

      <div style={{ flex: 1 }} />

      {/* Add New Theme Icon */}
      <button
        onClick={() => {
          setEditingTheme(null);
          setShowColorPicker(true);
        }}
        style={settingsToolbarButtonStyle(theme)}
        {...subtleHoverHandlers}
        title="Create New Theme"
      >
        <Plus size={18} />
      </button>
    </div>

    {/* Theme Grid */}
    <div style={{ 
      display: 'grid', 
      gridTemplateColumns: 'repeat(2, 1fr)', 
      gap: 6,
      maxHeight: 300,
      overflowY: 'auto',
      padding: 4
    }}>
      {themes.map(t => (
        <button
          key={t.name}
          onClick={() => {
            setTheme(t);
            onShowSettings(); // Close settings
            setSettingsView('main');
          }}
          style={{
            background: t.bg,
            border: theme.name === t.name ? `2px solid ${t.accent}` : '2px solid transparent',
            borderRadius: theme.borderRadius,
            padding: 12,
            cursor: 'pointer',
            fontSize: 11,
            fontWeight: 600,
            color: t.text,
            textAlign: 'center',
            transition: 'all 0.2s',
            position: 'relative',
            minHeight: 48
          }}
        >
          {t.name}
          {theme.name === t.name && (
            <div style={{
              position: 'absolute',
              top: 4,
              right: 4,
              color: t.accent,
              fontSize: 14
            }}>✓</div>
          )}
        </button>
      ))}
    </div>
  </>
);

export default ThemesSettingsView;
