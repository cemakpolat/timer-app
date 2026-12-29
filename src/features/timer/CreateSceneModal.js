import React, { useState } from 'react';
import { Plus, Wand2 } from 'lucide-react';
import { Button, Modal } from '../../components/ui';
import '../../styles/ff-app.css';
import { SCENES } from './scenes';

// The form state lives here and survives closing the modal (it is always
// mounted and renders nothing while closed), so a half-filled form is kept.
export default function CreateSceneModal({ open, onClose }) {
  const [newSceneName, setNewSceneName] = useState('');
  const [newSceneEmoji, setNewSceneEmoji] = useState('');
  const [newSceneBg, setNewSceneBg] = useState('');
  const [newSceneCard, setNewSceneCard] = useState('');
  const [newSceneAccent, setNewSceneAccent] = useState('#3b82f6');
  const [newSceneDescription, setNewSceneDescription] = useState('');

  const canCreate = !!(newSceneName && newSceneEmoji && newSceneBg && newSceneCard);

  const handleBgColor = (e) => {
    const color = e.target.value;
    // Replace the first color in an existing two-stop gradient, otherwise start a new one
    const gradientMatch = newSceneBg.match(/linear-gradient\(([^,]+),\s*([^,]+)\s+(\d+)%,\s*([^,]+)\s+(\d+)%\)/);
    if (newSceneBg && gradientMatch) {
      setNewSceneBg(`linear-gradient(${gradientMatch[1]}, ${color} ${gradientMatch[3]}%, ${gradientMatch[4]} ${gradientMatch[5]}%)`);
    } else {
      setNewSceneBg(`linear-gradient(135deg, ${color} 0%, ${color} 100%)`);
    }
  };

  const handleCardColor = (e) => {
    const color = e.target.value;
    const rgb = `${parseInt(color.slice(1, 3), 16)}, ${parseInt(color.slice(3, 5), 16)}, ${parseInt(color.slice(5, 7), 16)}`;
    // Keep the alpha of an existing rgba() value
    const rgbaMatch = newSceneCard.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/);
    setNewSceneCard(`rgba(${rgb}, ${newSceneCard && rgbaMatch ? rgbaMatch[4] : 0.3})`);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canCreate) return;
    // Add new scene to SCENES object
    const sceneKey = newSceneName.toLowerCase().replace(/\s+/g, '');
    SCENES[sceneKey] = {
      name: newSceneName,
      emoji: newSceneEmoji,
      bg: newSceneBg,
      card: newSceneCard,
      accent: newSceneAccent,
      description: newSceneDescription || `${newSceneName} environment`
    };

    setNewSceneName('');
    setNewSceneEmoji('');
    setNewSceneBg('');
    setNewSceneCard('');
    setNewSceneAccent('#3b82f6');
    setNewSceneDescription('');

    onClose();

    window.dispatchEvent(new CustomEvent('app-toast', {
      detail: { message: `✅ Scene "${newSceneName}" created!`, type: 'success', ttl: 3000 }
    }));
  };

  if (!open) {
    return null;
  }

  return (
    <Modal
      onClose={onClose}
      titleId="create-scene-title"
      title="Create New Scene"
      subtitle="Design a custom backdrop, card colour and accent."
      icon={<Wand2 size={22} strokeWidth={1.75} />}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="create-scene-form" disabled={!canCreate} icon={<Plus size={17} strokeWidth={1.75} aria-hidden="true" />}>
            Create Scene
          </Button>
        </>
      }
    >
      <form id="create-scene-form" className="ff-form" onSubmit={handleSubmit}>
        <div className="ff-field-grid ff-field-grid--2">
          <div className="ff-field">
            <label htmlFor="create-scene-name" className="ff-field__label">Scene Name</label>
            <input
              id="create-scene-name"
              type="text"
              className="ff-input"
              value={newSceneName}
              onChange={(e) => setNewSceneName(e.target.value)}
              placeholder="e.g., Meditation, Study, Gaming..."
            />
          </div>
          <div className="ff-field">
            <label htmlFor="create-scene-emoji" className="ff-field__label">Emoji Icon</label>
            <input
              id="create-scene-emoji"
              type="text"
              className="ff-input"
              value={newSceneEmoji}
              onChange={(e) => setNewSceneEmoji(e.target.value)}
              placeholder="e.g., 🧘, 📖, 🎮..."
            />
          </div>
        </div>

        <div className="ff-field">
          <label htmlFor="create-scene-bg" className="ff-field__label">Background Gradient (CSS)</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="color"
              className="ff-color-input"
              defaultValue="#3b82f6"
              onChange={handleBgColor}
              title="Pick gradient start color"
              aria-label="Pick gradient start color"
            />
            <input
              id="create-scene-bg"
              type="text"
              className="ff-input"
              value={newSceneBg}
              onChange={(e) => setNewSceneBg(e.target.value)}
              placeholder="e.g., linear-gradient(135deg, #ff6b6b 0%, #4ecdc4 100%)"
              style={{ flex: 1, minWidth: 0, fontFamily: 'monospace' }}
            />
          </div>
        </div>

        <div className="ff-field">
          <label htmlFor="create-scene-card" className="ff-field__label">Card Background Color</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="color"
              className="ff-color-input"
              defaultValue="#ffffff"
              onChange={handleCardColor}
              title="Pick card background color"
              aria-label="Pick card background color"
            />
            <input
              id="create-scene-card"
              type="text"
              className="ff-input"
              value={newSceneCard}
              onChange={(e) => setNewSceneCard(e.target.value)}
              placeholder="e.g., rgba(255, 107, 107, 0.3)"
              style={{ flex: 1, minWidth: 0, fontFamily: 'monospace' }}
            />
          </div>
        </div>

        <div className="ff-field">
          <label htmlFor="create-scene-accent" className="ff-field__label">Accent Color</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="color"
              className="ff-color-input"
              value={newSceneAccent}
              onChange={(e) => setNewSceneAccent(e.target.value)}
              aria-label="Pick accent color"
            />
            <input
              id="create-scene-accent"
              type="text"
              className="ff-input"
              value={newSceneAccent}
              onChange={(e) => setNewSceneAccent(e.target.value)}
              style={{ flex: 1, minWidth: 0, fontFamily: 'monospace' }}
            />
          </div>
        </div>

        {newSceneBg && (
          <div className="ff-field">
            <span className="ff-field__label">Preview</span>
            <div style={{ background: newSceneBg, borderRadius: 'var(--ff-radius)', padding: 16, border: '1px solid var(--ff-border)' }}>
              <div style={{ background: newSceneCard || 'var(--ff-surface-2)', borderRadius: 'var(--ff-radius-sm)', padding: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span aria-hidden="true" style={{ fontSize: 22 }}>{newSceneEmoji}</span>
                <strong style={{ color: newSceneAccent, overflowWrap: 'anywhere' }}>{newSceneName || 'Scene name'}</strong>
              </div>
            </div>
          </div>
        )}

        <div className="ff-field">
          <label htmlFor="create-scene-description" className="ff-field__label">Description</label>
          <textarea
            id="create-scene-description"
            className="ff-input ff-textarea"
            value={newSceneDescription}
            onChange={(e) => setNewSceneDescription(e.target.value)}
            placeholder="Describe the mood and purpose of this scene..."
            rows={3}
          />
        </div>
      </form>
    </Modal>
  );
}
