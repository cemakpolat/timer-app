import React, { useCallback } from 'react';
import { Blend } from 'lucide-react';
import { Chip, Modal } from '../ui';
import '../../styles/ff-settings.css';

const PRESETS = [
  { label: 'Low', value: 0.5 },
  { label: 'Medium', value: 0.75 },
  { label: 'Full', value: 1 },
];

const OpacityModal = ({ themeOpacity, setThemeOpacity, onClose }) => {
  const normalizedThemeOpacity = Number.isFinite(Number(themeOpacity))
    ? Math.min(1, Math.max(0, Number(themeOpacity)))
    : 1;
  const percent = Math.round(normalizedThemeOpacity * 100);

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
    <Modal
      onClose={onClose}
      titleId="opacity-modal-title"
      title="Theme Opacity"
      subtitle={`Adjust element visibility. 100% means fully visible. Current: ${percent}%`}
      icon={<Blend size={20} strokeWidth={1.75} aria-hidden="true" />}
      size="sm"
      className="ff-settings-dialog"
    >
      <div className="ff-range-field">
        <div className="ff-range-field__head">
          <span className="ff-field__label" aria-hidden="true">Opacity</span>
          <span className="ff-range-field__value" aria-hidden="true">{percent}%</span>
        </div>
        <input
          type="range"
          className="ff-range"
          aria-label="Theme opacity"
          aria-valuetext={`${percent}%`}
          min="0"
          max="100"
          step="5"
          value={percent}
          onChange={(e) => handleThemeOpacityChange(e.target.value)}
        />
        <div aria-hidden="true" className="ff-range-scale">
          <span>Hidden</span>
          <span>50%</span>
          <span>Visible</span>
        </div>
      </div>

      <div role="group" aria-label="Opacity presets" className="ff-preset-grid ff-preset-grid--3">
        {PRESETS.map((preset) => (
          <Chip
            key={preset.label}
            pressed={Math.abs(normalizedThemeOpacity - preset.value) < 0.01}
            onClick={() => setThemeOpacity(Math.min(1, Math.max(0, preset.value)))}
          >
            {preset.label}
          </Chip>
        ))}
      </div>
    </Modal>
  );
};

export default OpacityModal;
