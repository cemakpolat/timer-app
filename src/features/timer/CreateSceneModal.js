import React, { useState } from 'react';
import { getTextOpacity } from '../../utils/colorContrast';
import { SCENES } from './scenes';

// The form state lives here and survives closing the modal (it is always
// mounted and renders nothing while closed), so a half-filled form is kept.
export default function CreateSceneModal({ theme, open, onClose }) {
  const [newSceneName, setNewSceneName] = useState('');
  const [newSceneEmoji, setNewSceneEmoji] = useState('');
  const [newSceneBg, setNewSceneBg] = useState('');
  const [newSceneCard, setNewSceneCard] = useState('');
  const [newSceneAccent, setNewSceneAccent] = useState('#3b82f6');
  const [newSceneDescription, setNewSceneDescription] = useState('');

  if (!open) {
    return null;
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={onClose}>
      <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 24, maxWidth: 500, width: '90%', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ margin: 0, marginBottom: 20, color: theme.text }}>Create New Scene</h3>
    
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 12, color: getTextOpacity(theme, 0.6), marginBottom: 6 }}>Scene Name</label>
          <input
            type="text"
            value={newSceneName}
            onChange={(e) => setNewSceneName(e.target.value)}
            placeholder="e.g., Meditation, Study, Gaming..."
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

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 12, color: getTextOpacity(theme, 0.6), marginBottom: 6 }}>Emoji Icon</label>
          <input
            type="text"
            value={newSceneEmoji}
            onChange={(e) => setNewSceneEmoji(e.target.value)}
            placeholder="e.g., 🧘, 📖, 🎮..."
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

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 12, color: getTextOpacity(theme, 0.6), marginBottom: 6 }}>Background Gradient (CSS)</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="color"
              value="#3b82f6"
              onChange={(e) => {
                const color = e.target.value;
                if (!newSceneBg) {
                  setNewSceneBg(`linear-gradient(135deg, ${color} 0%, ${color} 100%)`);
                } else {
                  // Replace the first color in the gradient
                  const gradientMatch = newSceneBg.match(/linear-gradient\(([^,]+),\s*([^,]+)\s+(\d+)%,\s*([^,]+)\s+(\d+)%\)/);
                  if (gradientMatch) {
                    setNewSceneBg(`linear-gradient(${gradientMatch[1]}, ${color} ${gradientMatch[3]}%, ${gradientMatch[4]} ${gradientMatch[5]}%)`);
                  } else {
                    setNewSceneBg(`linear-gradient(135deg, ${color} 0%, ${color} 100%)`);
                  }
                }
              }}
              style={{
                width: 50,
                height: 40,
                border: 'none',
                borderRadius: theme.borderRadius,
                cursor: 'pointer'
              }}
              title="Pick gradient start color"
            />
            <input
              type="text"
              value={newSceneBg}
              onChange={(e) => setNewSceneBg(e.target.value)}
              placeholder="e.g., linear-gradient(135deg, #ff6b6b 0%, #4ecdc4 100%)"
              style={{
                flex: 1,
                background: 'rgba(255,255,255,0.05)',
                border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: 12,
                color: theme.text,
                fontSize: 14,
                fontFamily: 'monospace'
              }}
            />
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 12, color: getTextOpacity(theme, 0.6), marginBottom: 6 }}>Card Background Color</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="color"
              value="#ffffff"
              onChange={(e) => {
                const color = e.target.value;
                if (!newSceneCard) {
                  setNewSceneCard(`rgba(${parseInt(color.slice(1,3),16)}, ${parseInt(color.slice(3,5),16)}, ${parseInt(color.slice(5,7),16)}, 0.3)`);
                } else {
                  // Replace the rgb values while keeping alpha
                  const rgbaMatch = newSceneCard.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/);
                  if (rgbaMatch) {
                    setNewSceneCard(`rgba(${parseInt(color.slice(1,3),16)}, ${parseInt(color.slice(3,5),16)}, ${parseInt(color.slice(5,7),16)}, ${rgbaMatch[4]})`);
                  } else {
                    setNewSceneCard(`rgba(${parseInt(color.slice(1,3),16)}, ${parseInt(color.slice(3,5),16)}, ${parseInt(color.slice(5,7),16)}, 0.3)`);
                  }
                }
              }}
              style={{
                width: 50,
                height: 40,
                border: 'none',
                borderRadius: theme.borderRadius,
                cursor: 'pointer'
              }}
              title="Pick card background color"
            />
            <input
              type="text"
              value={newSceneCard}
              onChange={(e) => setNewSceneCard(e.target.value)}
              placeholder="e.g., rgba(255, 107, 107, 0.3)"
              style={{
                flex: 1,
                background: 'rgba(255,255,255,0.05)',
                border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: 12,
                color: theme.text,
                fontSize: 14,
                fontFamily: 'monospace'
              }}
            />
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 12, color: getTextOpacity(theme, 0.6), marginBottom: 6 }}>Accent Color</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="color"
              value={newSceneAccent}
              onChange={(e) => setNewSceneAccent(e.target.value)}
              style={{
                width: 50,
                height: 40,
                border: 'none',
                borderRadius: theme.borderRadius,
                cursor: 'pointer'
              }}
            />
            <input
              type="text"
              value={newSceneAccent}
              onChange={(e) => setNewSceneAccent(e.target.value)}
              style={{
                flex: 1,
                background: 'rgba(255,255,255,0.05)',
                border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: 12,
                color: theme.text,
                fontSize: 14,
                fontFamily: 'monospace'
              }}
            />
          </div>
        </div>

        <div style={{ marginBottom: 24 }}>
          <label style={{ display: 'block', fontSize: 12, color: getTextOpacity(theme, 0.6), marginBottom: 6 }}>Description</label>
          <textarea
            value={newSceneDescription}
            onChange={(e) => setNewSceneDescription(e.target.value)}
            placeholder="Describe the mood and purpose of this scene..."
            rows={3}
            style={{
              width: '100%',
              background: 'rgba(255,255,255,0.05)',
              border: `1px solid ${getTextOpacity(theme, 0.1)}`,
              borderRadius: theme.borderRadius,
              padding: 12,
              color: theme.text,
              fontSize: 14,
              resize: 'vertical'
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={() => {
              if (newSceneName && newSceneEmoji && newSceneBg && newSceneCard) {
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
            
                // Reset form
                setNewSceneName('');
                setNewSceneEmoji('');
                setNewSceneBg('');
                setNewSceneCard('');
                setNewSceneAccent('#3b82f6');
                setNewSceneDescription('');
            
                // Close modal
                onClose();
            
                // Show success message
                window.dispatchEvent(new CustomEvent('app-toast', {
                  detail: { message: `✅ Scene "${newSceneName}" created!`, type: 'success', ttl: 3000 }
                }));
              }
            }}
            disabled={!newSceneName || !newSceneEmoji || !newSceneBg || !newSceneCard}
            style={{
              flex: 1,
              background: (newSceneName && newSceneEmoji && newSceneBg && newSceneCard) ? theme.accent : 'rgba(255,255,255,0.1)',
              border: 'none',
              borderRadius: theme.borderRadius,
              padding: 12,
              color: theme.text,
              cursor: (newSceneName && newSceneEmoji && newSceneBg && newSceneCard) ? 'pointer' : 'not-allowed',
              fontSize: 14,
              fontWeight: 600,
              opacity: (newSceneName && newSceneEmoji && newSceneBg && newSceneCard) ? 1 : 0.5
            }}
          >
            Create Scene
          </button>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.05)',
              border: `1px solid ${getTextOpacity(theme, 0.1)}`,
              borderRadius: theme.borderRadius,
              padding: 12,
              color: getTextOpacity(theme, 0.6),
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: 600
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
