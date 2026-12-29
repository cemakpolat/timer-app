import React from 'react';
import { Palette, Pencil } from 'lucide-react';
import { Button, Modal } from '../../components/ui';
import '../../styles/ff-settings.css';

export default function ThemeEditorModal({ settings }) {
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
  const closeEditor = () => {
    setShowColorPicker(false);
    setEditingTheme(null);
  };
  const canSave = Boolean(newThemeName.trim());

  const colorFields = [
    { id: 'theme-editor-background', label: 'Background', value: newThemeBg, set: setNewThemeBg },
    { id: 'theme-editor-card', label: 'Card', value: newThemeCard, set: setNewThemeCard },
    { id: 'theme-editor-accent', label: 'Accent', value: newThemeAccent, set: setNewThemeAccent },
    { id: 'theme-editor-text', label: 'Text', value: newThemeText, set: setNewThemeText },
  ];
  const HeaderIcon = editingTheme ? Pencil : Palette;

  return (
    <Modal
      onClose={closeEditor}
      titleId="theme-editor-title"
      title={editingTheme ? 'Edit Theme' : 'Create Custom Theme'}
      icon={<HeaderIcon size={20} strokeWidth={1.75} aria-hidden="true" />}
      size="md"
      className="ff-settings-dialog"
      footer={(
        <>
          <Button variant="secondary" onClick={closeEditor}>Cancel</Button>
          <Button variant="primary" onClick={saveCustomTheme} disabled={!canSave}>
            {editingTheme ? 'Update Theme' : 'Save Theme'}
          </Button>
        </>
      )}
    >
      <div className="ff-field">
        <label htmlFor="theme-editor-name" className="ff-field__label">Theme Name</label>
        <input
          id="theme-editor-name"
          type="text"
          className="ff-input"
          value={newThemeName}
          onChange={(e) => setNewThemeName(e.target.value)}
          placeholder="Enter theme name..."
        />
      </div>

      <div className="ff-field-grid ff-field-grid--2">
        {colorFields.map((field) => (
          <div key={field.id} className="ff-field">
            <label htmlFor={field.id} className="ff-field__label">{field.label}</label>
            <div className="ff-color-field">
              <input
                id={field.id}
                type="color"
                className="ff-color-swatch"
                value={field.value}
                onChange={(e) => field.set(e.target.value)}
              />
              <input
                type="text"
                className="ff-input"
                aria-label={`${field.label} colour hex value`}
                value={field.value}
                onChange={(e) => field.set(e.target.value)}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="ff-field">
        <div id="theme-editor-preview-label" className="ff-field__label">Preview</div>
        <div
          role="img"
          aria-labelledby="theme-editor-preview-label"
          className="ff-theme-preview"
          style={{ background: newThemeBg, borderColor: newThemeAccent }}
        >
          <div className="ff-theme-preview__card" style={{ background: newThemeCard, color: newThemeText }}>
            Sample Text
          </div>
        </div>
      </div>
    </Modal>
  );
}
