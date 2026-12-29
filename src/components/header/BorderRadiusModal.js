import React from 'react';
import { SquareRoundCorner } from 'lucide-react';
import { Chip, Modal } from '../ui';
import '../../styles/ff-settings.css';

const PRESETS = [
  { label: 'Sharp', value: 0 },
  { label: 'Medium', value: 12 },
  { label: 'Rounded', value: 24 },
];

const BorderRadiusModal = ({ customBorderRadius, setCustomBorderRadius, onClose }) => {
  const radius = customBorderRadius ?? 12;

  return (
    <Modal
      onClose={onClose}
      titleId="border-radius-modal-title"
      title="Border Radius"
      subtitle={`Adjust the corner rounding of UI elements. Current: ${customBorderRadius}px`}
      icon={<SquareRoundCorner size={20} strokeWidth={1.75} aria-hidden="true" />}
      size="sm"
      className="ff-settings-dialog"
    >
      <div className="ff-range-field">
        <div className="ff-range-field__head">
          <span className="ff-field__label" aria-hidden="true">Corner radius</span>
          <span className="ff-range-field__value" aria-hidden="true">{radius}px</span>
        </div>
        <input
          type="range"
          className="ff-range"
          aria-label="Border radius"
          aria-valuetext={`${radius}px`}
          min="0"
          max="32"
          step="2"
          value={radius}
          onChange={(e) => setCustomBorderRadius(parseInt(e.target.value, 10))}
        />
        <div aria-hidden="true" className="ff-range-scale">
          <span>0px</span>
          <span>16px</span>
          <span>32px</span>
        </div>
      </div>

      <div role="group" aria-label="Border radius presets" className="ff-preset-grid ff-preset-grid--3">
        {PRESETS.map((preset) => (
          <Chip
            key={preset.label}
            pressed={customBorderRadius === preset.value}
            onClick={() => setCustomBorderRadius(preset.value)}
          >
            {preset.label}
          </Chip>
        ))}
      </div>
    </Modal>
  );
};

export default BorderRadiusModal;
