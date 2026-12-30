import React, { useCallback, useRef, useState } from 'react';
import { Users, Clock, CalendarClock, CalendarCheck, Music, Plus, Tag, Timer, BellRing } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useTimers } from '../../hooks/useTimers';
import { getStepDurationSec, getTotalDurationSec } from '../../utils/duration';
import useDialogFocus from '../../hooks/useDialogFocus';
import { getWorkoutTemplate } from '../../services/workoutTemplates';
import { Button, Modal, Select } from '../ui';
import { EmojiIcon } from '../ui/icons';
import '../../styles/ff-rooms.css';

/**
 * Helper component to render a timer button
 */
const TimerButton = ({ timer, isSelected, onSelect }) => {
  const isComposite = timer.isSequence || timer.exercises || timer.group === 'Sequences';
  let displayDuration = `${timer.duration} ${timer.unit || 'min'}`;

  if (isComposite) {
    if (timer.steps) {
      const totalSec = getTotalDurationSec(timer.steps);
      displayDuration = `${Math.floor(totalSec / 60)}m`;
    } else if (timer.exercises) {
      const totalSec = getTotalDurationSec(timer.exercises);
      displayDuration = `${Math.floor(totalSec / 60)}m`;
    }
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={!!isSelected}
      className="ff-option ff-rooms-timer-option"
    >
      <span className="ff-option__text">
        <span className="ff-option__title">
          {timer.emoji && <EmojiIcon emoji={timer.emoji} size={16} style={{ marginRight: 6, verticalAlign: '-3px' }} />}
          {timer.name}
        </span>
        <span className="ff-option__desc">{timer.group || timer.category || 'Other'}</span>
      </span>
      <span className="ff-rooms-timer-option__meta">
        {isComposite && <span className="ff-badge ff-rooms-badge">Composite</span>}
        {timer.exercises && <span className="ff-badge ff-rooms-badge">Template</span>}
        <span>{displayDuration}</span>
      </span>
    </button>
  );
};

/**
 * Modal for creating a new focus room
 */
const CreateRoomModal = ({ onClose, onCreateRoom, savedTimers = [], prefillTemplateId = null }) => {
  // Get unified timer list from timerService via useTimers hook
  // This includes both built-in templates and custom timers
  const { allTimers } = useTimers('workout');

  // Merge templates and custom timers for display, and include legacy `savedTimers` (backward-compat)
  const legacyTimers = Array.isArray(savedTimers)
    ? savedTimers.map((t) => ({
        ...t,
        id: t.id || `legacy-${(t.name || '').replace(/\s+/g, '-').toLowerCase()}`,
        metadata: {
          ...(t.metadata || {}),
          source: t.metadata?.source || 'legacy',
          isEditable: !!t.id && !!t.metadata?.isEditable,
          isTemplate: !!t.metadata?.isTemplate
        }
      }))
    : [];

  // Merge avoiding duplicates by id or name
  const merged = [
    ...allTimers,
    ...legacyTimers.filter((lt) => !allTimers.find(at => at.id === lt.id || (at.name && at.name === lt.name)))
  ];

  // Workout templates live in a separate catalogue; include a prefilled one so it can be selected.
  const prefillWorkout = prefillTemplateId && !merged.some(t => t.id === prefillTemplateId)
    ? getWorkoutTemplate(prefillTemplateId)
    : null;
  if (prefillWorkout) merged.unshift(prefillWorkout);

  const combinedTimers = merged.length > 0 ? merged : (Array.isArray(savedTimers) ? savedTimers : []);
  const availableTimers = combinedTimers.filter(t => t !== null && t !== undefined);

  // Separate templates and custom timers for optgroup display (include legacy as custom)
  const templateTimers = availableTimers.filter(t => t.metadata?.source === 'template');
  const customTimersList = availableTimers.filter(t => t.metadata?.source === 'custom' || t.metadata?.source === 'legacy');

  const [roomName, setRoomName] = useState('');
  const [maxParticipants, setMaxParticipants] = useState(10);
  const [timerTab, setTimerTab] = useState(prefillTemplateId ? 'available' : 'new'); // 'new' or 'available'
  const [duration, setDuration] = useState(25);
  const [selectedTimer, setSelectedTimer] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [emptyRoomDelay, setEmptyRoomDelay] = useState(2); // minutes
  const [scheduleRoom, setScheduleRoom] = useState(false); // Phase 2a: enable scheduling
  const [scheduledDate, setScheduledDate] = useState(''); // Date in YYYY-MM-DD format
  const [scheduledTime, setScheduledTime] = useState(''); // Time in HH:mm format
  const [selectedTag, setSelectedTag] = useState('other'); // Tag for room categorization
  const [prefillTemplate, setPrefillTemplate] = useState(null);
  const [isCreating, setIsCreating] = useState(false); // Prevent double submission
  const [selectedAmbient, setSelectedAmbient] = useState('None');
  const [ambientAutoStart, setAmbientAutoStart] = useState(false);

  /**
   * Generate a unique display name by combining user input with a generated suffix
   */
  const generateUniqueDisplayName = (userInput) => {
    if (!userInput || userInput.trim() === '') {
      // Generate a random name if no input
      const adjectives = ['Swift', 'Bright', 'Calm', 'Bold', 'Wise', 'Quick', 'Gentle', 'Sharp'];
      const nouns = ['Eagle', 'Wolf', 'Bear', 'Fox', 'Owl', 'Lion', 'Tiger', 'Hawk'];
      const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
      const noun = nouns[Math.floor(Math.random() * nouns.length)];
      const suffix = Math.random().toString(36).substring(2, 5);
      return `${adj}${noun}${suffix}`;
    }

    // Clean the user input
    const cleanInput = userInput.trim();
    
    // Generate a short unique suffix (3 characters)
    const suffix = Math.random().toString(36).substring(2, 5);
    
    // Combine user input with suffix
    return `${cleanInput}${suffix}`;
  };

  // Get all available timers (including composite timers)
  // const availableTimers = savedTimers.filter(t => t !== null && t !== undefined);

  // Available tags for rooms (with colors matching FocusRoomsPanel)
  const availableTags = [
    { value: 'work', label: 'Work', color: '#ef4444' },
    { value: 'study', label: 'Study', color: '#3b82f6' },
    { value: 'fitness', label: 'Fitness', color: '#10b981' },
    { value: 'meditation', label: 'Meditation', color: '#8b5cf6' },
    { value: 'creative', label: 'Creative', color: '#f59e0b' },
    { value: 'social', label: 'Social', color: '#ec4899' },
    { value: 'other', label: 'Other', color: '#6b7280' }
  ];

  // const { alert } = useModal();
  const { showToast } = useToast();

  // Load prefill template on mount or when prefillTemplateId changes
  const appliedPrefillId = useRef(null);
  React.useEffect(() => {
    if (prefillTemplateId && prefillTemplateId !== appliedPrefillId.current) {
      const template = availableTimers.find(t => t.id === prefillTemplateId);
      if (template) {
        appliedPrefillId.current = prefillTemplateId;
        setPrefillTemplate(template);
        setSelectedTimer(template);
        setTimerTab('available');
        setRoomName(`${template.name} session`);
      }
    }
  }, [prefillTemplateId, availableTimers]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!roomName.trim()) {
      showToast('Please enter a room name', 'error', 4000);
      return;
    }

    if (!displayName.trim()) {
      // Generate a unique name if none provided
      const generatedName = generateUniqueDisplayName('');
      setDisplayName(generatedName);
    }

    if (timerTab === 'available' && !selectedTimer) {
      showToast('Please select a timer', 'error', 4000);
      return;
    }

    // Phase 2a: Validate scheduling inputs if enabled
    if (scheduleRoom) {
      if (!scheduledDate || !scheduledTime) {
        showToast('Please select both date and time for scheduling', 'error', 4000);
        return;
      }
      // Parse date and time into a timestamp
      const scheduledDateTime = new Date(`${scheduledDate}T${scheduledTime}`);
      if (isNaN(scheduledDateTime.getTime())) {
        showToast('Invalid date or time', 'error', 4000);
        return;
      }
      if (scheduledDateTime.getTime() <= Date.now()) {
        showToast('Scheduled time must be in the future', 'error', 4000);
        return;
      }
    }

    const finalDisplayName = displayName.trim() || generateUniqueDisplayName('');
    if (!displayName.trim()) {
      setDisplayName(finalDisplayName);
    }
    
    const roomData = {
      name: roomName.trim(),
      maxParticipants: parseInt(maxParticipants),
      creatorName: finalDisplayName,
      tag: selectedTag // Add tag to room data
    };

    // emptyRoomDelay is in minutes; convert to seconds for the service
    if (emptyRoomDelay && !Number.isNaN(parseInt(emptyRoomDelay, 10))) {
      roomData.emptyRoomRemovalDelaySec = parseInt(emptyRoomDelay, 10) * 60;
    }

    // Phase 2a: Add scheduledFor if scheduling is enabled
    if (scheduleRoom && scheduledDate && scheduledTime) {
      const scheduledDateTime = new Date(`${scheduledDate}T${scheduledTime}`);
      roomData.scheduledFor = scheduledDateTime.getTime();
    }

    // Persist ambient music selection (if any) and whether it should auto-start
    roomData.ambientSound = selectedAmbient && selectedAmbient !== 'None' ? selectedAmbient : null;
    roomData.ambientAutoStart = !!ambientAutoStart;

    if (timerTab === 'new') {
      roomData.duration = parseInt(duration) * 60; // Convert to seconds
      roomData.timerType = 'single';
    } else {
      // Using an available timer
      const isComposite = selectedTimer.isSequence || selectedTimer.exercises;
      roomData.timerType = isComposite ? 'composite' : 'single';
      if (selectedTimer.isSequence) {
        roomData.compositeTimer = selectedTimer;
        roomData.duration = getTotalDurationSec(selectedTimer.steps);
      } else if (selectedTimer.exercises) {
        // Normalize exercises -> steps so room storage uses a consistent composite shape
        const steps = selectedTimer.exercises.map(ex => ({
          name: ex.name || 'Unnamed Exercise',
          duration: ex.duration || 60,
          unit: (ex.unit === 'seconds' || ex.unit === 'sec') ? 'sec' : (ex.unit || 'min'),
          type: ex.type || 'work',
          color: ex.color || '#3b82f6',
          accent: ex.accent || ex.color || '#3b82f6'
        }));
        roomData.compositeTimer = { ...selectedTimer, steps };
        roomData.timerType = 'composite';
        roomData.duration = getTotalDurationSec(steps);
      } else {
        roomData.duration = getStepDurationSec(selectedTimer);
      }
    }

    try {
      setIsCreating(true);
      await onCreateRoom(roomData);
      onClose();
    } catch (err) {
      // Show inline feedback if creation failed (e.g., duplicate name or permission error)
      const msg = err?.message || 'Failed to create room';
      showToast(msg, 'error', 5000);
    } finally {
      setIsCreating(false);
    }
  };

  // 3 presets + an editable custom slot (4 boxes total)
  const presetDurations = [
    { label: '5m', value: 5 },
    { label: '15m', value: 15 },
    { label: '25m', value: 25 }
  ];

  // 3 presets + editable last box
  const presetParticipants = [
    { label: '2', value: 2 },
    { label: '5', value: 5 },
    { label: '10', value: 10 }
  ];

  // In-modal custom editors (replace window.prompt)
  const [showDurationEditor, setShowDurationEditor] = useState(false);
  const [tempDuration, setTempDuration] = useState(duration);
  const [showParticipantsEditor, setShowParticipantsEditor] = useState(false);
  const [tempParticipants, setTempParticipants] = useState(maxParticipants);

  const dialogRef = useDialogFocus({ onClose });
  const durationButtonRef = useRef(null);
  const participantsButtonRef = useRef(null);
  const durationInputRef = useRef(null);
  const participantsInputRef = useRef(null);

  const closeDurationEditor = useCallback(() => {
    setShowDurationEditor(false);
    durationButtonRef.current?.focus();
  }, []);
  const closeParticipantsEditor = useCallback(() => {
    setShowParticipantsEditor(false);
    participantsButtonRef.current?.focus();
  }, []);
  const saveDuration = () => {
    const val = parseInt(tempDuration, 10);
    if (!Number.isNaN(val) && val > 0) setDuration(Math.min(720, val));
    closeDurationEditor();
  };
  const saveParticipants = () => {
    const val = parseInt(tempParticipants, 10);
    if (!Number.isNaN(val) && val >= 2) setMaxParticipants(Math.min(100, val));
    closeParticipantsEditor();
  };

  React.useEffect(() => {
    if (showDurationEditor) durationInputRef.current?.focus();
  }, [showDurationEditor]);
  React.useEffect(() => {
    if (showParticipantsEditor) participantsInputRef.current?.focus();
  }, [showParticipantsEditor]);

  // Enter saves and Escape cancels only the inline editor (not the whole dialog)
  const editorKeyDown = (onSave, onCancel) => (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.nativeEvent.stopPropagation();
      onCancel();
    }
  };

  const isCustomDuration = !presetDurations.some(p => p.value === duration);
  const isCustomParticipants = !presetParticipants.some(p => p.value === maxParticipants);
  const otherTimers = availableTimers.filter(t => !t.metadata?.source);

  return (
    <Modal
      dialogRef={dialogRef}
      onClose={onClose}
      titleId="create-room-title"
      title="Create Focus Room"
      subtitle="Set up a shared session and focus together in real time."
      icon={<Users size={22} strokeWidth={1.75} />}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="create-room-form" disabled={isCreating} icon={<Plus size={17} strokeWidth={1.75} aria-hidden="true" />}>
            {isCreating ? 'Creating...' : 'Create Room'}
          </Button>
        </>
      }
    >
      <form id="create-room-form" onSubmit={handleSubmit} className="ff-form">
        {/* Template Preview (if prefilled) */}
        {prefillTemplate && (
          <div className="ff-callout">
            <span aria-hidden="true" style={{ fontSize: 22, lineHeight: 1 }}>
              <EmojiIcon emoji={prefillTemplate.emoji} fallback={Timer} size={20} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 650 }}>{prefillTemplate.name}</div>
              {prefillTemplate.description && <p className="ff-hint" style={{ margin: '2px 0 6px' }}>{prefillTemplate.description}</p>}
              <div className="ff-meta">
                {prefillTemplate.duration && <span><Clock size={13} strokeWidth={1.75} aria-hidden="true" /> {Math.floor(prefillTemplate.duration / 60)}m</span>}
                {prefillTemplate.difficulty && <span>{prefillTemplate.difficulty}</span>}
                {prefillTemplate.category && <span><Tag size={13} strokeWidth={1.75} aria-hidden="true" /> {prefillTemplate.category}</span>}
              </div>
            </div>
          </div>
        )}

        {/* Step 1: basics */}
        <section className="ff-section" aria-labelledby="create-room-basics-title">
          <h3 id="create-room-basics-title" className="ff-section__title">1 · Basics</h3>
          <div className="ff-field-grid ff-field-grid--2">
            <div className="ff-field">
              <label htmlFor="create-room-name" className="ff-field__label">Room Name *</label>
              <input
                id="create-room-name"
                required
                type="text"
                className="ff-input"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="e.g., Deep Work Session, Study Together..."
                data-autofocus
              />
            </div>
            <div className="ff-field">
              <label htmlFor="create-room-display-name" className="ff-field__label">Your Display Name *</label>
              <input
                id="create-room-display-name"
                required
                aria-describedby="create-room-display-name-hint"
                type="text"
                className="ff-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                onBlur={(e) => {
                  // Generate unique name when user finishes typing
                  if (e.target.value.trim()) {
                    setDisplayName(generateUniqueDisplayName(e.target.value));
                  }
                }}
                placeholder="Enter your name (we'll make it unique)..."
              />
              <p id="create-room-display-name-hint" className="ff-hint">
                A unique suffix will be added to ensure your name is unique
              </p>
            </div>
          </div>

          <div className="ff-field">
            <div id="create-room-category-label" className="ff-field__label">Room Category</div>
            <div role="group" aria-labelledby="create-room-category-label" className="ff-chip-row ff-chip-row--wrap">
              {availableTags.map((tag) => (
                <button
                  key={tag.value}
                  type="button"
                  className="ff-chip"
                  onClick={() => setSelectedTag(tag.value)}
                  aria-pressed={selectedTag === tag.value}
                >
                  <span aria-hidden="true" className="ff-rooms-dot" style={{ background: tag.color }} />
                  {tag.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Step 2: timer */}
        <section className="ff-section" aria-labelledby="create-room-timer-label">
          <h3 id="create-room-timer-label" className="ff-section__title">
            <Clock size={14} strokeWidth={1.75} aria-hidden="true" /> 2 · Session Timer
          </h3>
          <div role="group" aria-labelledby="create-room-timer-label" className="ff-rooms-tabs">
            <button type="button" onClick={() => setTimerTab('new')} aria-pressed={timerTab === 'new'}>
              New Timer
            </button>
            <button type="button" onClick={() => setTimerTab('available')} aria-pressed={timerTab === 'available'}>
              Available Timers
            </button>
          </div>

          {timerTab === 'new' && (
            <>
              <div role="group" aria-label="Session length" className="ff-rooms-preset-grid">
                {presetDurations.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className="ff-option"
                    onClick={() => setDuration(preset.value)}
                    aria-pressed={duration === preset.value}
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  ref={durationButtonRef}
                  type="button"
                  className={`ff-option${isCustomDuration ? ' is-selected' : ''}`}
                  aria-label={isCustomDuration ? `Custom session length, ${duration} minutes` : 'Custom session length'}
                  aria-expanded={showDurationEditor}
                  aria-controls="create-room-duration-editor"
                  onClick={() => { setTempDuration(duration); setShowDurationEditor(true); }}
                >
                  {isCustomDuration ? `${duration}m` : 'Custom'}
                </button>
              </div>
              {showDurationEditor && (
                <div id="create-room-duration-editor" className="ff-rooms-inline-editor">
                  <div className="ff-field">
                    <label htmlFor="create-room-custom-duration" id="create-room-duration-editor-title" className="ff-field__label">Custom Session Length</label>
                    <input
                      ref={durationInputRef}
                      id="create-room-custom-duration"
                      type="number"
                      className="ff-input ff-input--number"
                      aria-describedby="create-room-custom-duration-hint"
                      value={tempDuration}
                      onChange={(e) => setTempDuration(Math.max(1, Math.min(720, parseInt(e.target.value || 0))))}
                      onKeyDown={editorKeyDown(saveDuration, closeDurationEditor)}
                    />
                    <p id="create-room-custom-duration-hint" className="ff-hint">Enter duration in minutes (max 720)</p>
                  </div>
                  <div className="ff-chip-row ff-chip-row--wrap" style={{ marginBottom: 28 }}>
                    <Button size="sm" variant="ghost" onClick={closeDurationEditor}>Cancel</Button>
                    <Button size="sm" onClick={saveDuration}>Save</Button>
                  </div>
                </div>
              )}
            </>
          )}

          {timerTab === 'available' && (
            <div className="ff-rooms-timer-list">
              {availableTimers.length === 0 ? (
                <div className="ff-empty ff-muted">
                  No timers available yet. Create timers in the Timer tab first.
                </div>
              ) : (
                <>
                  {templateTimers.length > 0 && (
                    <>
                      <div className="ff-label" style={{ margin: '4px 2px 0' }}>Templates</div>
                      {templateTimers.map((timer, idx) => (
                        <TimerButton
                          key={idx}
                          timer={timer}
                          isSelected={selectedTimer?.id === timer.id}
                          onSelect={() => setSelectedTimer(timer)}
                        />
                      ))}
                    </>
                  )}

                  {customTimersList.length > 0 && (
                    <>
                      <div className="ff-label" style={{ margin: '8px 2px 0' }}>My Timers</div>
                      {customTimersList.map((timer, idx) => (
                        <TimerButton
                          key={idx}
                          timer={timer}
                          isSelected={selectedTimer?.id === timer.id}
                          onSelect={() => setSelectedTimer(timer)}
                        />
                      ))}
                    </>
                  )}

                  {/* Legacy Saved Timers (for backward compatibility) */}
                  {savedTimers.length > 0 && otherTimers.length > 0 && (
                    <>
                      <div className="ff-label" style={{ margin: '8px 2px 0' }}>Other</div>
                      {otherTimers.map((timer, idx) => (
                        <TimerButton
                          key={idx}
                          timer={timer}
                          isSelected={selectedTimer?.name === timer.name}
                          onSelect={() => setSelectedTimer(timer)}
                        />
                      ))}
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </section>

        {/* Step 3: people & schedule */}
        <section className="ff-section" aria-labelledby="create-room-people-title">
          <h3 id="create-room-people-title" className="ff-section__title">3 · People &amp; Schedule</h3>
          <div className="ff-field">
            <div id="create-room-participants-label" className="ff-field__label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={14} strokeWidth={1.75} aria-hidden="true" /> Max Participants
            </div>
            <div role="group" aria-labelledby="create-room-participants-label" className="ff-rooms-preset-grid">
              {presetParticipants.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  className="ff-option"
                  onClick={() => setMaxParticipants(preset.value)}
                  aria-pressed={maxParticipants === preset.value}
                >
                  {preset.label}
                </button>
              ))}
              <button
                ref={participantsButtonRef}
                type="button"
                className={`ff-option${isCustomParticipants ? ' is-selected' : ''}`}
                aria-label={isCustomParticipants ? `Custom max participants, ${maxParticipants}` : 'Custom max participants'}
                aria-expanded={showParticipantsEditor}
                aria-controls="create-room-participants-editor"
                onClick={() => { setTempParticipants(maxParticipants); setShowParticipantsEditor(true); }}
              >
                {isCustomParticipants ? String(maxParticipants) : 'Custom'}
              </button>
            </div>
          </div>
          {showParticipantsEditor && (
            <div id="create-room-participants-editor" className="ff-rooms-inline-editor">
              <div className="ff-field">
                <label htmlFor="create-room-custom-participants" id="create-room-participants-editor-title" className="ff-field__label">Custom Max Participants</label>
                <input
                  ref={participantsInputRef}
                  id="create-room-custom-participants"
                  type="number"
                  className="ff-input ff-input--number"
                  aria-describedby="create-room-custom-participants-hint"
                  value={tempParticipants}
                  onChange={(e) => setTempParticipants(Math.max(2, Math.min(100, parseInt(e.target.value || 0))))}
                  onKeyDown={editorKeyDown(saveParticipants, closeParticipantsEditor)}
                />
                <p id="create-room-custom-participants-hint" className="ff-hint">Enter a number between 2 and 100</p>
              </div>
              <div className="ff-chip-row ff-chip-row--wrap" style={{ marginBottom: 28 }}>
                <Button size="sm" variant="ghost" onClick={closeParticipantsEditor}>Cancel</Button>
                <Button size="sm" onClick={saveParticipants}>Save</Button>
              </div>
            </div>
          )}

          <div className="ff-field">
            <div className="ff-field__label">Schedule Room (Optional)</div>
            <button
              type="button"
              className="ff-option"
              onClick={() => setScheduleRoom(!scheduleRoom)}
              aria-pressed={!!scheduleRoom}
            >
              <span className="ff-option__icon" aria-hidden="true">
                {scheduleRoom ? <CalendarCheck size={18} strokeWidth={1.75} /> : <BellRing size={18} strokeWidth={1.75} />}
              </span>
              <span className="ff-option__text">
                <span className="ff-option__title">{scheduleRoom ? 'Room Scheduled' : 'Schedule for Later'}</span>
                <span className="ff-option__desc">Participants can join once the scheduled time arrives.</span>
              </span>
            </button>
          </div>
          {scheduleRoom && (
            <div className="ff-field-grid ff-field-grid--2">
              <div className="ff-field">
                <label htmlFor="create-room-date" className="ff-field__label">Date</label>
                <input
                  id="create-room-date"
                  type="date"
                  className="ff-input"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>
              <div className="ff-field">
                <label htmlFor="create-room-time" className="ff-field__label">Time</label>
                <input
                  id="create-room-time"
                  type="time"
                  className="ff-input"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="ff-field">
            <label htmlFor="create-room-empty-delay" className="ff-field__label">
              Empty-room removal delay (minutes)
            </label>
            <input
              id="create-room-empty-delay"
              aria-describedby="create-room-empty-delay-hint"
              type="number"
              className="ff-input ff-input--number ff-input--short"
              value={emptyRoomDelay}
              onChange={(e) => setEmptyRoomDelay(Math.max(0, Math.min(1440, parseInt(e.target.value) || 0)))}
              min="0"
              max="1440"
            />
            <p id="create-room-empty-delay-hint" className="ff-hint">Set to 0 to disable automatic empty-room removal.</p>
          </div>
        </section>

        {/* Step 4: ambience */}
        <section className="ff-section" aria-labelledby="create-room-music-title">
          <h3 id="create-room-music-title" className="ff-section__title">
            <Music size={14} strokeWidth={1.75} aria-hidden="true" /> 4 · Ambience
          </h3>
          <div className="ff-field">
            <label htmlFor="create-room-music" className="ff-field__label">Room Music</label>
            <Select
              id="create-room-music"
              className="ff-input ff-select"
              value={selectedAmbient}
              onChange={(e) => setSelectedAmbient(e.target.value)}
            >
              <option value="None">None</option>
              <option value="Nature - Forest Rain">Nature - Forest Rain</option>
              <option value="Nature - Gentle Stream">Nature - Gentle Stream</option>
              <option value="Nature - Ocean Waves">Nature - Ocean Waves</option>
              <option value="Deep Work - Piano Focus">Deep Work - Piano Focus</option>
              <option value="Pomodoro - Atmospheric Focus">Pomodoro - Atmospheric Focus</option>
            </Select>
          </div>
          <label className="ff-check">
            <input type="checkbox" checked={ambientAutoStart} onChange={(e) => setAmbientAutoStart(e.target.checked)} />
            Start when session begins
          </label>
        </section>

        {/* Summary */}
        <section className="ff-section" aria-labelledby="create-room-summary-title">
          <h3 id="create-room-summary-title" className="ff-section__title">Room Summary</h3>
          <div className="ff-rooms-summary">
            <div className="ff-kv"><span>Room</span><strong>{roomName || 'Unnamed Room'}</strong></div>
            <div className="ff-kv"><span>Host</span><strong>{displayName || 'Anonymous'}</strong></div>
            {timerTab === 'new' ? (
              <div className="ff-kv"><span>Duration</span><strong>{duration} minutes</strong></div>
            ) : selectedTimer ? (
              <div className="ff-kv">
                <span>Timer</span>
                <strong>
                  {selectedTimer.name}
                  {' · '}
                  {selectedTimer.isSequence || selectedTimer.exercises || selectedTimer.group === 'Sequences'
                    ? (selectedTimer.isSequence ? `Composite • ${selectedTimer.steps?.length} steps` : `Routine • ${selectedTimer.exercises?.length} exercises`)
                    : `${selectedTimer.duration} ${selectedTimer.unit || 'min'}`}
                </strong>
              </div>
            ) : (
              <div className="ff-kv"><span>Timer</span><strong>Not selected</strong></div>
            )}
            <div className="ff-kv"><span>Capacity</span><strong>Up to {maxParticipants} people</strong></div>
            {scheduleRoom && scheduledDate && scheduledTime && (
              <div className="ff-kv">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <CalendarClock size={14} strokeWidth={1.75} aria-hidden="true" /> Scheduled
                </span>
                <strong>{new Date(`${scheduledDate}T${scheduledTime}`).toLocaleString()}</strong>
              </div>
            )}
          </div>
        </section>
      </form>
    </Modal>
  );
};

export default CreateRoomModal;
