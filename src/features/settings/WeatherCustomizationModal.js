import React from 'react';
import { CloudRain } from 'lucide-react';
import { getWeatherEffectLabel } from '../../utils/weatherEffects';
import { Button, Modal } from '../../components/ui';
import '../../styles/ff-settings.css';

export default function WeatherCustomizationModal({ settings }) {
  const { editingWeather, setEditingWeather, weatherConfig, setWeatherConfig } = settings;
  const close = () => setEditingWeather(null);
  const config = weatherConfig[editingWeather] || {};
  const color = config.color || '#ffffff';
  const opacityPercent = Math.round((config.opacity ?? 1) * 100);
  const velocityPercent = Math.round((config.velocity ?? 1) * 100);
  const update = (patch) => setWeatherConfig((prev) => ({
    ...prev,
    [editingWeather]: { ...prev[editingWeather], ...patch },
  }));

  return (
    <Modal
      onClose={close}
      titleId="weather-customization-title"
      title={`Customize ${getWeatherEffectLabel(editingWeather)}`}
      icon={<CloudRain size={20} strokeWidth={1.75} aria-hidden="true" />}
      size="sm"
      footer={<Button variant="primary" onClick={close}>Done</Button>}
    >
      <div className="ff-field">
        <label htmlFor="weather-customization-color" className="ff-field__label">Color</label>
        <div className="ff-color-field">
          <input
            id="weather-customization-color"
            type="color"
            className="ff-color-swatch"
            value={color}
            onChange={(e) => update({ color: e.target.value })}
          />
          <span aria-hidden="true" className="ff-input" style={{ display: 'flex', alignItems: 'center' }}>{color}</span>
        </div>
      </div>

      <div className="ff-range-field">
        <label htmlFor="weather-customization-opacity" className="ff-field__label">
          Opacity ({opacityPercent}%)
        </label>
        <input
          id="weather-customization-opacity"
          type="range"
          className="ff-range"
          aria-valuetext={`${opacityPercent}%`}
          min="0"
          max="1"
          step="0.1"
          value={config.opacity ?? 1}
          onChange={(e) => update({ opacity: parseFloat(e.target.value) })}
        />
      </div>

      <div className="ff-range-field">
        <label htmlFor="weather-customization-velocity" className="ff-field__label">
          Velocity ({velocityPercent}%)
        </label>
        <input
          id="weather-customization-velocity"
          type="range"
          className="ff-range"
          aria-valuetext={`${velocityPercent}%`}
          aria-describedby="weather-customization-velocity-hint"
          min="0.1"
          max="3"
          step="0.1"
          value={config.velocity ?? 1}
          onChange={(e) => update({ velocity: parseFloat(e.target.value) })}
        />
        <div id="weather-customization-velocity-hint" className="ff-range-scale">
          <span>Slow</span>
          <span>Fast</span>
        </div>
      </div>
    </Modal>
  );
}
