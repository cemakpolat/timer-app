import React, { useState } from 'react';
import { Play, Save, ChevronUp, ChevronDown, ChevronRight, X, ListChecks, Timer, Users, Target, Lightbulb, Palette } from 'lucide-react';
import { WORKOUT_CATEGORIES, WORKOUT_DIFFICULTIES, COMMON_TAGS } from '../../services/workoutTemplates';
import { Button, Card, IconButton, SectionHeader, Select } from '../ui';
import { useDesign } from '../../design/DesignContext';
import StepAmbienceEditor from './StepAmbienceEditor';
import { describeStepAmbience } from '../../utils/stepAmbience';

// `label` is the <option> text (native options can't hold SVG icons); `Icon` is used everywhere else.
const SESSION_TYPES = {
  routine: { name: 'Routine', label: '📝 Routine', Icon: ListChecks, description: 'Multi-step routines and sequences' },
  timer: { name: 'Timer', label: '⏱️ Timer', Icon: Timer, description: 'Simple countdown timers' },
  meeting: { name: 'Meeting', label: '👥 Meeting', Icon: Users, description: 'Meeting and presentation timers' },
  focus: { name: 'Focus Session', label: '🎯 Focus Session', Icon: Target, description: 'Concentration and productivity sessions' }
};

/**
 * CompositePanel Component
 * Handles sequence builder for creating multi-step timer sequences
 */
const CompositePanel = ({
  showBuilder,
  setShowBuilder,
  seqName,
  setSeqName,
  sequence,
  setSequence,
  moveSequenceStep,
  startSequence,
  saveSequence,
}) => {
  const { label } = useDesign();
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('mixed');
  const [difficulty, setDifficulty] = useState('intermediate');
  const [sessionType, setSessionType] = useState('routine');
  const [emoji, setEmoji] = useState('⭐');
  const [tagsInput, setTagsInput] = useState('');
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  const [isRoomCompatible, setIsRoomCompatible] = useState(true);
  const [recommendedParticipants, setRecommendedParticipants] = useState(2);
  const [ambienceStepIdx, setAmbienceStepIdx] = useState(null);

  const parseTags = (input) => {
    return input.split(',').map(t => t.trim()).filter(Boolean);
  };

  const getTagSuggestions = () => {
    const currentTags = parseTags(tagsInput);
    const lastTag = currentTags[currentTags.length - 1] || '';
    if (lastTag.length < 2) return [];
    
    return COMMON_TAGS.filter(tag => 
      tag.toLowerCase().includes(lastTag.toLowerCase()) && 
      !currentTags.slice(0, -1).includes(tag)
    ).slice(0, 5);
  };

  const addTagSuggestion = (tag) => {
    const currentTags = parseTags(tagsInput);
    currentTags[currentTags.length - 1] = tag;
    setTagsInput(currentTags.join(', ') + ', ');
    setShowTagSuggestions(false);
  };

  const handleSave = () => {
    // Validation: require name and category
    if (!seqName || seqName.trim() === '') {
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Please enter a sequence name', type: 'error', ttl: 3000 } }));
      return;
    }
    if (!category || category === 'all') {
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Please select a category', type: 'error', ttl: 3000 } }));
      return;
    }

    const metadata = {
      description,
      category,
      difficulty,
      sessionType,
      emoji,
      tags: parseTags(tagsInput),
      isRoomCompatible,
      recommendedParticipants
    };

    saveSequence(metadata);
  };

  const tagSuggestions = showTagSuggestions ? getTagSuggestions() : [];
  const totalMinutes = Math.ceil(sequence.reduce((sum, t) => sum + (t.unit === 'sec' ? t.duration : t.duration * 60), 0) / 60);
  const canSave = Boolean(seqName && category);
  const selectedSessionType = SESSION_TYPES[sessionType];
  const SessionIcon = selectedSessionType?.Icon || ListChecks;
  return (
    <Card>
      <SectionHeader
        title={label('composite.heading')}
        actions={(
          <Button size="sm" variant={showBuilder ? 'secondary' : 'primary'} onClick={() => setShowBuilder(!showBuilder)} aria-expanded={showBuilder}>
            {showBuilder ? 'Close' : 'Build Routine'}
          </Button>
        )}
      />
      <p className="ff-hint ff-hint--intro">{label('composite.description')}</p>

      {showBuilder && (
        <div className="ff-stack">
          <input
            type="text"
            aria-label="Sequence name"
            placeholder="Sequence name"
            value={seqName}
            onChange={(e) => setSeqName(e.target.value)}
            className="ff-input"
          />

          {sequence.length > 0 && (
            <>
              <ol className="ff-list ff-steps" aria-label="Routine steps">
                {sequence.map((step, idx) => {
                  const ambienceSummary = describeStepAmbience(step);
                  const isEditingAmbience = ambienceStepIdx === idx;
                  return (
                  <li key={idx} className="ff-list-item ff-step ff-step--with-ambience">
                    <div className="ff-step__reorder">
                      <IconButton label={`Move ${step.name} up`} className="ff-icon-btn--sm" onClick={() => { setAmbienceStepIdx(null); moveSequenceStep(idx, -1); }} disabled={idx === 0}>
                        <ChevronUp size={16} aria-hidden="true" />
                      </IconButton>
                      <IconButton label={`Move ${step.name} down`} className="ff-icon-btn--sm" onClick={() => { setAmbienceStepIdx(null); moveSequenceStep(idx, 1); }} disabled={idx === sequence.length - 1}>
                        <ChevronDown size={16} aria-hidden="true" />
                      </IconButton>
                    </div>
                    <span className="ff-step__index">{idx + 1}</span>
                    <span className="ff-timer-item__swatch" style={{ background: step.color }} aria-hidden="true" />
                    <div className="ff-timer-item__body">
                      <div className="ff-timer-item__name">{step.name}</div>
                      <div className="ff-hint">{step.duration} {step.unit}</div>
                      {ambienceSummary && (
                        <div className="ff-step__ambience-summary">
                          <Palette size={12} aria-hidden="true" /> {ambienceSummary}
                        </div>
                      )}
                    </div>
                    {idx < sequence.length - 1 && <ChevronRight size={16} className="ff-step__next" aria-hidden="true" />}
                    <IconButton
                      label={`Ambience for ${step.name}`}
                      aria-expanded={isEditingAmbience}
                      onClick={() => setAmbienceStepIdx(isEditingAmbience ? null : idx)}
                    >
                      <Palette size={16} aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      label={`Remove ${step.name}`}
                      onClick={() => {
                        setAmbienceStepIdx(null);
                        setSequence(prev => prev.filter((_, i) => i !== idx));
                      }}
                    >
                      <X size={16} aria-hidden="true" />
                    </IconButton>
                    {isEditingAmbience && (
                      <StepAmbienceEditor
                        step={step}
                        idPrefix={`composite-step-${idx}`}
                        onChange={(nextStep) => setSequence(prev => prev.map((s, i) => (i === idx ? nextStep : s)))}
                      />
                    )}
                  </li>
                  );
                })}
              </ol>

              <div className="ff-field">
                <label htmlFor="composite-description" className="ff-field__label">Description</label>
                <textarea
                  id="composite-description"
                  placeholder="Description (optional)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  className="ff-input ff-textarea"
                />
              </div>

              <div className="ff-field">
                <label htmlFor="composite-session-type" className="ff-field__label">Session type</label>
                <Select id="composite-session-type" aria-describedby="composite-session-type-hint" value={sessionType} onChange={(e) => setSessionType(e.target.value)} className="ff-input ff-select">
                  {Object.keys(SESSION_TYPES).map(key => (
                    <option key={key} value={key}>{SESSION_TYPES[key].label}</option>
                  ))}
                </Select>
                <p id="composite-session-type-hint" className="ff-hint" style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
                  <SessionIcon size={16} strokeWidth={1.75} aria-hidden="true" style={{ color: 'var(--ff-accent)', flex: 'none' }} />
                  {selectedSessionType?.description}
                </p>
              </div>

              <div className="ff-field-grid ff-field-grid--2">
                <div className="ff-field">
                  <label htmlFor="composite-category" className="ff-field__label">Category</label>
                  <Select id="composite-category" value={category} onChange={(e) => setCategory(e.target.value)} className="ff-input ff-select">
                    {Object.keys(WORKOUT_CATEGORIES).map(key => (
                      <option key={key} value={key}>{WORKOUT_CATEGORIES[key].name}</option>
                    ))}
                  </Select>
                </div>
                <div className="ff-field">
                  <label htmlFor="composite-difficulty" className="ff-field__label">Difficulty</label>
                  <Select id="composite-difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="ff-input ff-select">
                    {Object.keys(WORKOUT_DIFFICULTIES).map(key => (
                      <option key={key} value={key}>{WORKOUT_DIFFICULTIES[key].name}</option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="ff-inline-fields">
                <input type="text" aria-label="Emoji" placeholder="Emoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} className="ff-input ff-input--emoji" />
                <div className="ff-combobox">
                  <input
                    type="text"
                    aria-label="Tags"
                    placeholder="tags (comma separated)"
                    value={tagsInput}
                    onChange={(e) => {
                      setTagsInput(e.target.value);
                      setShowTagSuggestions(true);
                    }}
                    onFocus={() => setShowTagSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowTagSuggestions(false), 200)}
                    className="ff-input"
                  />
                  {tagSuggestions.length > 0 && (
                    <div className="ff-menu ff-combobox__menu">
                      {tagSuggestions.map(tag => (
                        <button key={tag} type="button" className="ff-menu__item" onClick={() => addTagSuggestion(tag)}>{tag}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="ff-inline-fields ff-inline-fields--wrap">
                <label className="ff-check">
                  <input type="checkbox" checked={isRoomCompatible} onChange={(e) => setIsRoomCompatible(e.target.checked)} />
                  Available for Focus Rooms
                </label>
                <input type="number" inputMode="numeric" min={1} aria-label="Recommended participants" value={recommendedParticipants} onChange={(e) => setRecommendedParticipants(parseInt(e.target.value || '1'))} className="ff-input ff-input--number ff-input--short" placeholder="Participants" />
              </div>

              <div className="ff-preview">
                <div className="ff-preview__main">
                  <span className="ff-preview__emoji" aria-hidden="true">{emoji}</span>
                  <div>
                    <div className="ff-timer-item__name">{seqName || 'Untitled'}</div>
                    <div className="ff-hint">{description || 'No description'}</div>
                  </div>
                </div>
                <div className="ff-preview__meta ff-hint">
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <SessionIcon size={14} strokeWidth={1.75} aria-hidden="true" />
                    {selectedSessionType?.name || sessionType}
                  </div>
                  <div>{Object.keys(WORKOUT_CATEGORIES).includes(category) ? WORKOUT_CATEGORIES[category].name : category}</div>
                  <div>{WORKOUT_DIFFICULTIES[difficulty]?.name || difficulty}</div>
                </div>
                <div className="ff-preview__summary ff-hint">{sequence.length} steps • {totalMinutes} min</div>
              </div>

              <div className="ff-button-row">
                <Button block size="lg" onClick={startSequence} icon={<Play size={18} aria-hidden="true" />}>Start</Button>
                <Button block size="lg" variant="secondary" onClick={handleSave} disabled={!canSave} icon={<Save size={18} aria-hidden="true" />}>Save</Button>
              </div>
            </>
          )}

          <div className="ff-callout ff-callout--plain">
            <Lightbulb size={18} strokeWidth={1.75} aria-hidden="true" style={{ color: 'var(--ff-accent)' }} />
            <span>Click + on timers below to build sequence</span>
          </div>
        </div>
      )}
    </Card>
  );
};

export default CompositePanel;
