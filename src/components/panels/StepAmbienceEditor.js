import React from 'react';
import { Select } from '../ui';
import { SCENES } from '../../features/timer/scenes';
import {
  PHASE_IMAGE_OPTIONS,
  PHASE_SOUND_OPTIONS,
  PHASE_VIDEO_OPTIONS,
  SILENT_SOUND,
  withStepAmbience,
} from '../../utils/stepAmbience';

const ROOM_MUSIC = '';

/**
 * Per-step ambience picker (scene, backdrop, sound) for the routine builder.
 * Only built-in media is offered so every Focus Room member sees and hears the same thing.
 */
export default function StepAmbienceEditor({ step, idPrefix, onChange }) {
  const ambience = step.ambience || {};
  const backdropValue = ambience.image ? `image:${ambience.image}` : ambience.video ? `video:${ambience.video}` : 'none';
  const soundValue = ambience.sound || ROOM_MUSIC;

  const update = (changes) => onChange(withStepAmbience(step, changes));

  const handleBackdrop = (value) => {
    const [type, id] = value.split(':');
    update({ ambience: { image: type === 'image' ? id : undefined, video: type === 'video' ? id : undefined } });
  };

  return (
    <div className="ff-step__ambience" role="group" aria-label={`Ambience for ${step.name}`}>
      <div className="ff-field">
        <label htmlFor={`${idPrefix}-scene`} className="ff-field__label">Scene colours</label>
        <Select id={`${idPrefix}-scene`} className="ff-input ff-select" value={step.scene || 'none'} onChange={(e) => update({ scene: e.target.value })}>
          {Object.entries(SCENES).map(([key, scene]) => (
            <option key={key} value={key}>{scene.name}</option>
          ))}
        </Select>
      </div>
      <div className="ff-field">
        <label htmlFor={`${idPrefix}-backdrop`} className="ff-field__label">Backdrop</label>
        <Select id={`${idPrefix}-backdrop`} className="ff-input ff-select" value={backdropValue} onChange={(e) => handleBackdrop(e.target.value)}>
          <option value="none">None</option>
          <optgroup label="Images">
            {PHASE_IMAGE_OPTIONS.map(({ id, name }) => <option key={id} value={`image:${id}`}>{name}</option>)}
          </optgroup>
          <optgroup label="Videos">
            {PHASE_VIDEO_OPTIONS.map(({ id, name }) => <option key={id} value={`video:${id}`}>{name}</option>)}
          </optgroup>
        </Select>
      </div>
      <div className="ff-field">
        <label htmlFor={`${idPrefix}-sound`} className="ff-field__label">Sound</label>
        <Select id={`${idPrefix}-sound`} className="ff-input ff-select" value={soundValue} onChange={(e) => update({ ambience: { sound: e.target.value || undefined } })}>
          <option value={ROOM_MUSIC}>Keep room music</option>
          <option value={SILENT_SOUND}>Silence</option>
          {PHASE_SOUND_OPTIONS.map((name) => <option key={name} value={name}>{name}</option>)}
        </Select>
      </div>
    </div>
  );
}
