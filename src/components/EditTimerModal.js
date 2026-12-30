import React, { useState, useEffect } from 'react';
import { ChevronUp, ChevronDown, ChevronRight, Dumbbell, Plus, Save, Trash2 } from 'lucide-react';
import { getTotalDurationSec } from '../utils/duration';
import useDialogFocus from '../hooks/useDialogFocus';
import { Button, Modal, Select } from './ui';
import StepAmbienceEditor from './panels/StepAmbienceEditor';
import { describeStepAmbience } from '../utils/stepAmbience';
import '../styles/ff-app.css';

// Step colours are user data (stored with the routine), so a concrete default is required.
const DEFAULT_STEP_COLOR = '#ef4444';

const EditTimerModal = ({ timer, onSave, onClose }) => {
  const [local, setLocal] = useState(timer || {});
  const [openAccordion, setOpenAccordion] = useState(null);
  const dialogRef = useDialogFocus({ isOpen: !!timer, onClose });

  useEffect(() => setLocal(timer || {}), [timer]);

  if (!timer) return null;

  const updateStep = (index, changes) => {
    const steps = (local.exercises || []).slice();
    steps[index] = { ...steps[index], ...changes };
    setLocal(prev => ({ ...prev, exercises: steps }));
  };

  const replaceStep = (index, step) => {
    const steps = (local.exercises || []).slice();
    steps[index] = step;
    setLocal(prev => ({ ...prev, exercises: steps }));
  };

  const addStep = () => {
    const newStep = { name: 'New Step', duration: 30, unit: 'sec', type: 'work', color: DEFAULT_STEP_COLOR };
    setLocal(prev => ({ ...prev, exercises: [...(prev.exercises || []), newStep] }));
  };

  const removeStep = (index) => {
    const steps = (local.exercises || []).slice();
    steps.splice(index, 1);
    setLocal(prev => ({ ...prev, exercises: steps }));
  };

  const moveStep = (index, dir) => {
    const steps = (local.exercises || []).slice();
    const target = index + dir;
    if (target < 0 || target >= steps.length) return;
    const tmp = steps[target];
    steps[target] = steps[index];
    steps[index] = tmp;
    setLocal(prev => ({ ...prev, exercises: steps }));
  };

  const totalDuration = getTotalDurationSec(local.exercises, 'sec');

  const steps = local.exercises || [];
  const setMeta = (changes) => setLocal(prev => ({ ...prev, metadata: { ...(prev.metadata || {}), ...changes } }));
  const field = (id, label, key, placeholder = label) => (
    <div className="ff-field">
      <label htmlFor={id} className="ff-field__label">{label}</label>
      <input id={id} className="ff-input" value={local[key] || ''} onChange={(e) => setLocal(prev => ({ ...prev, [key]: e.target.value }))} placeholder={placeholder} />
    </div>
  );

  return (
    <Modal
      dialogRef={dialogRef}
      onClose={onClose}
      titleId="edit-timer-title"
      title="Edit Workout"
      subtitle="Update details, room settings and steps."
      icon={<Dumbbell size={22} strokeWidth={1.75} />}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave(local)} icon={<Save size={17} strokeWidth={1.75} aria-hidden="true" />}>Save Changes</Button>
        </>
      }
    >
      <div className="ff-form">
        <section className="ff-section" aria-labelledby="edit-timer-details">
          <h3 id="edit-timer-details" className="ff-section__title">Details</h3>
          <div className="ff-field-grid ff-field-grid--2">
            {field('edit-timer-name', 'Name', 'name')}
            {field('edit-timer-emoji', 'Emoji', 'emoji')}
          </div>
          <div className="ff-field">
            <label htmlFor="edit-timer-description" className="ff-field__label">Description</label>
            <textarea id="edit-timer-description" className="ff-input ff-textarea" value={local.description || ''} onChange={(e) => setLocal(prev => ({ ...prev, description: e.target.value }))} placeholder="Description" rows={2} />
          </div>
          <div className="ff-field-grid ff-field-grid--2">
            {field('edit-timer-category', 'Category', 'category')}
            {field('edit-timer-difficulty', 'Difficulty', 'difficulty')}
          </div>
          <div className="ff-field">
            <label htmlFor="edit-timer-tags" className="ff-field__label">Tags (comma separated)</label>
            <input id="edit-timer-tags" className="ff-input" value={(local.tags || []).join(', ')} onChange={(e) => setLocal(prev => ({ ...prev, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) }))} placeholder="Tags (comma separated)" />
          </div>
        </section>

        <section className="ff-section" aria-labelledby="edit-timer-rooms">
          <h3 id="edit-timer-rooms" className="ff-section__title">Focus Rooms</h3>
          <label className="ff-switch-row ff-check" style={{ display: 'flex' }}>
            <span style={{ color: 'var(--ff-text)' }}>Available for Focus Rooms</span>
            <input type="checkbox" checked={!!local.metadata?.isRoomCompatible} onChange={(e) => setMeta({ isRoomCompatible: e.target.checked })} />
          </label>
          <div className="ff-field-grid ff-field-grid--2">
            <div className="ff-field">
              <label htmlFor="edit-timer-participants" className="ff-field__label">Recommended participants</label>
              <input id="edit-timer-participants" className="ff-input" type="number" min={1} value={local.metadata?.recommendedParticipants || ''} onChange={(e) => setMeta({ recommendedParticipants: parseInt(e.target.value || '0') })} placeholder="Recommended participants" />
            </div>
            <div className="ff-kv ff-card ff-card--inset" style={{ alignSelf: 'end', justifyContent: 'center' }}>
              <span>{steps.length} steps • {Math.ceil(totalDuration / 60)} min</span>
            </div>
          </div>
        </section>

        <section className="ff-section" aria-labelledby="edit-timer-steps">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h3 id="edit-timer-steps" className="ff-section__title" style={{ margin: 0 }}>Exercises / Steps</h3>
            <Button size="sm" variant="secondary" onClick={addStep} aria-label="+ Add Step" icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}>Add Step</Button>
          </div>

          <ul className="ff-list">
            {steps.map((step, idx) => {
              const isOpen = openAccordion === idx;
              const isLast = idx === steps.length - 1;
              return (
                <li key={idx} className="ff-edit-step">
                  {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the row is a mouse convenience; the inner button is the keyboard toggle */}
                  <div className="ff-edit-step__header" onClick={() => setOpenAccordion(isOpen ? null : idx)}>
                    <div className="ff-edit-step__move">
                      <button type="button" className="ff-icon-btn ff-icon-btn--sm" aria-label={`Move step ${idx + 1} up`} onClick={(e) => { e.stopPropagation(); moveStep(idx, -1); }} disabled={idx === 0}>
                        <ChevronUp size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button type="button" className="ff-icon-btn ff-icon-btn--sm" aria-label={`Move step ${idx + 1} down`} onClick={(e) => { e.stopPropagation(); moveStep(idx, 1); }} disabled={isLast}>
                        <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                    <span className="ff-muted" style={{ fontSize: 'var(--ff-text-sm, 14px)', minWidth: 20 }}>{idx + 1}.</span>
                    <span className="ff-dot" style={{ background: step.color || DEFAULT_STEP_COLOR }} aria-hidden="true" />

                    {/* Step name and summary; clicks bubble to the header, which toggles the section */}
                    <button type="button" className="ff-edit-step__toggle" aria-expanded={isOpen} aria-controls={`edit-timer-step-${idx}`}>
                      <span className="ff-edit-step__name">{step.name || 'Unnamed Step'}</span>
                      <span className="ff-edit-step__meta">
                        <span>{step.duration || 0} {step.unit || 'sec'} • {step.type || 'work'}{describeStepAmbience(step) ? ` • ${describeStepAmbience(step)}` : ''}</span>
                        <ChevronRight size={16} strokeWidth={1.75} className="ff-edit-step__chevron" style={{ transform: isOpen ? 'rotate(90deg)' : 'none' }} aria-hidden="true" />
                      </span>
                    </button>
                  </div>

                  {isOpen && (
                    <div id={`edit-timer-step-${idx}`} className="ff-edit-step__body">
                      <div className="ff-field">
                        <label htmlFor={`edit-timer-step-${idx}-name`} className="ff-field__label">Step name</label>
                        <input id={`edit-timer-step-${idx}-name`} className="ff-input" value={step.name || ''} onChange={(e) => updateStep(idx, { name: e.target.value })} placeholder="Step name" />
                      </div>

                      <div className="ff-edit-step__grid">
                        <div className="ff-field">
                          <label htmlFor={`edit-timer-step-${idx}-duration`} className="ff-field__label">Duration</label>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <input id={`edit-timer-step-${idx}-duration`} className="ff-input" type="number" value={step.duration || 0} onChange={(e) => updateStep(idx, { duration: parseInt(e.target.value || '0') })} style={{ flex: 1, minWidth: 0 }} />
                            <Select aria-label="Duration unit" className="ff-input ff-select" value={step.unit || 'sec'} onChange={(e) => updateStep(idx, { unit: e.target.value })} style={{ width: 88, flex: 'none' }}>
                              <option value="sec">sec</option>
                              <option value="min">min</option>
                            </Select>
                          </div>
                        </div>

                        <div className="ff-field">
                          <label htmlFor={`edit-timer-step-${idx}-type`} className="ff-field__label">Type</label>
                          <Select id={`edit-timer-step-${idx}-type`} className="ff-input ff-select" value={step.type || 'work'} onChange={(e) => updateStep(idx, { type: e.target.value })}>
                            <option value="warmup">warmup</option>
                            <option value="work">work</option>
                            <option value="rest">rest</option>
                            <option value="cooldown">cooldown</option>
                          </Select>
                        </div>

                        <div className="ff-field">
                          <label htmlFor={`edit-timer-step-${idx}-color`} className="ff-field__label">Color</label>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <input id={`edit-timer-step-${idx}-color`} type="color" className="ff-color-input" value={step.color || DEFAULT_STEP_COLOR} onChange={(e) => updateStep(idx, { color: e.target.value })} />
                            <input className="ff-input" value={step.color || ''} onChange={(e) => updateStep(idx, { color: e.target.value })} placeholder={DEFAULT_STEP_COLOR} aria-label="Color hex value" style={{ flex: 1, minWidth: 0 }} />
                          </div>
                        </div>
                      </div>

                      <fieldset className="ff-edit-step__ambience">
                        <legend className="ff-field__label">Phase ambience (Focus Rooms)</legend>
                        <StepAmbienceEditor step={step} idPrefix={`edit-timer-step-${idx}-ambience`} onChange={(next) => replaceStep(idx, next)} />
                      </fieldset>

                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <Button variant="ghost" size="sm" className="ff-text-danger" onClick={() => removeStep(idx)} icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}>Remove Step</Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </Modal>
  );
};

export default EditTimerModal;
