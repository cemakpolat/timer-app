import React from 'react';
import { X } from 'lucide-react';
import { getWeatherEffectLabel } from '../../utils/weatherEffects';
import useDialogFocus from '../../hooks/useDialogFocus';

export default function WeatherCustomizationModal({ theme, settings }) {
  const { editingWeather, setEditingWeather, weatherConfig, setWeatherConfig } = settings;
  const dialogRef = useDialogFocus({ onClose: () => setEditingWeather(null) });

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.8)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      backdropFilter: 'blur(5px)'
    }} role="presentation" onClick={() => setEditingWeather(null)}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="weather-customization-title" style={{
        background: theme.card,
        borderRadius: theme.borderRadius,
        padding: 24,
        width: '90%',
        maxWidth: 400,
        border: '1px solid rgba(255,255,255,0.1)',
        boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
      }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 id="weather-customization-title" style={{ margin: 0, fontSize: 20, fontWeight: 600, color: theme.text }}>
            Customize {getWeatherEffectLabel(editingWeather)}
          </h2>
          <button
            onClick={() => setEditingWeather(null)}
            aria-label="Close"
            title="Close"
            style={{ background: 'none', border: 'none', color: theme.text, cursor: 'pointer', opacity: 0.7 }}
          >
            <X size={24} aria-hidden="true" />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <label htmlFor="weather-customization-color" style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500, color: theme.text, opacity: 0.8 }}>
              Color
            </label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                id="weather-customization-color"
                type="color"
                value={weatherConfig[editingWeather]?.color || '#ffffff'}
                onChange={(e) => setWeatherConfig(prev => ({
                  ...prev,
                  [editingWeather]: { ...prev[editingWeather], color: e.target.value }
                }))}
                style={{
                  width: 50,
                  height: 50,
                  padding: 0,
                  border: 'none',
                  borderRadius: theme.borderRadius,
                  cursor: 'pointer',
                  background: 'none'
                }}
              />
              <div aria-hidden="true" style={{ flex: 1, display: 'flex', alignItems: 'center', padding: '0 12px', background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius, color: theme.text, fontSize: 14 }}>
                {weatherConfig[editingWeather]?.color || '#ffffff'}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="weather-customization-opacity" style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500, color: theme.text, opacity: 0.8 }}>
              Opacity ({Math.round((weatherConfig[editingWeather]?.opacity ?? 1) * 100)}%)
            </label>
            <input
              id="weather-customization-opacity"
              type="range"
              aria-valuetext={`${Math.round((weatherConfig[editingWeather]?.opacity ?? 1) * 100)}%`}
              min="0"
              max="1"
              step="0.1"
              value={weatherConfig[editingWeather]?.opacity ?? 1}
              onChange={(e) => setWeatherConfig(prev => ({
                ...prev,
                [editingWeather]: { ...prev[editingWeather], opacity: parseFloat(e.target.value) }
              }))}
              style={{
                width: '100%',
                accentColor: theme.accent
              }}
            />
          </div>

          <div>
            <label htmlFor="weather-customization-velocity" style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500, color: theme.text, opacity: 0.8 }}>
              Velocity ({Math.round((weatherConfig[editingWeather]?.velocity ?? 1) * 100)}%)
            </label>
            <input
              id="weather-customization-velocity"
              type="range"
              aria-valuetext={`${Math.round((weatherConfig[editingWeather]?.velocity ?? 1) * 100)}%`}
              aria-describedby="weather-customization-velocity-hint"
              min="0.1"
              max="3"
              step="0.1"
              value={weatherConfig[editingWeather]?.velocity ?? 1}
              onChange={(e) => setWeatherConfig(prev => ({
                ...prev,
                [editingWeather]: { ...prev[editingWeather], velocity: parseFloat(e.target.value) }
              }))}
              style={{
                width: '100%',
                accentColor: theme.accent
              }}
            />
            <div id="weather-customization-velocity-hint" style={{ fontSize: 12, color: theme.text, opacity: 0.6, marginTop: 4 }}>
              Slow ← | → Fast
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
            <button
              onClick={() => setEditingWeather(null)}
              style={{
                background: theme.accent,
                color: '#000',
                border: 'none',
                borderRadius: theme.borderRadius,
                padding: '12px 24px',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
