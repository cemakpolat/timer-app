import React, { useId } from 'react';
import { Play, Plus, X, Save, ChevronRight, Trash2, Share, ChevronUp, ChevronDown } from 'lucide-react';
import { Button, Card, IconButton, SectionHeader, Select } from '../../components/ui';
import { useDesign } from '../../design/DesignContext';
import { SCENES } from './scenes';
import { getSceneIcon } from '../../components/ui/icons';

// "Your Timers": saved timers grouped in collapsible sections plus the create-timer form.
export default function TimerLibrarySection({ activeMainTab, activeFeatureTab, timer, library, saved, shareTimerGroup }) {
  const { setSequence, startSavedTimer } = timer;
  const {
    cancelCreateTimer,
    collapsedGroups,
    colorOptions,
    confirmDelete,
    createTimer,
    filteredGroups,
    groups,
    newTimerColor,
    newTimerGroup,
    newTimerMin,
    newTimerName,
    newTimerScene,
    newTimerUnit,
    setCollapsedGroups,
    setNewTimerColor,
    setNewTimerGroup,
    setNewTimerMin,
    setNewTimerName,
    setNewTimerScene,
    setNewTimerUnit,
    setShowCreateSceneModal,
    setShowCreateTimer,
    setShowGroupDropdown,
    showCreateTimer,
    showGroupDropdown,
  } = library;
  const { label } = useDesign();
  const sceneSelectId = useId();
  const canCreate = Boolean(newTimerName && newTimerMin);

  return (
    <Card>
      <SectionHeader
        title={label('library.heading')}
        actions={(
          <>
            <IconButton label="Expand All" onClick={() => setCollapsedGroups({})}>
              <ChevronDown size={16} aria-hidden="true" />
            </IconButton>
            <IconButton
              label="Collapse All"
              onClick={() => {
                const allGroups = {};
                groups.forEach(g => { allGroups[g] = true; });
                setCollapsedGroups(allGroups);
              }}
            >
              <ChevronUp size={16} aria-hidden="true" />
            </IconButton>
            {activeMainTab === 'timer' && (
              <Button size="sm" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setShowCreateTimer(!showCreateTimer)} aria-expanded={showCreateTimer}>
                {label('library.create')}
              </Button>
            )}
          </>
        )}
      />

      {showCreateTimer && (
        <div className="ff-subpanel">
          <input type="text" aria-label="Timer name" placeholder="Timer name" value={newTimerName} onChange={(e) => setNewTimerName(e.target.value)} className="ff-input" />
          <div className="ff-field-grid ff-field-grid--2">
            <div className="ff-inline-fields">
              <input
                type="number"
                inputMode="numeric"
                aria-label={newTimerUnit === 'min' ? 'Duration in minutes' : 'Duration in seconds'}
                placeholder={newTimerUnit === 'min' ? 'Minutes' : 'Seconds'}
                value={newTimerMin}
                onChange={(e) => setNewTimerMin(Math.max(0, parseInt(e.target.value) || 0))}
                className="ff-input ff-input--number"
              />
              <Select aria-label="Duration unit" value={newTimerUnit} onChange={(e) => setNewTimerUnit(e.target.value)} className="ff-input ff-select ff-select--narrow">
                <option value="min">Min</option>
                <option value="sec">Sec</option>
              </Select>
            </div>
            <div className="ff-combobox">
              <input type="text" aria-label="Group" placeholder="Group" value={newTimerGroup} onChange={(e) => setNewTimerGroup(e.target.value)} onFocus={() => setShowGroupDropdown(true)} onBlur={() => setTimeout(() => setShowGroupDropdown(false), 200)} className="ff-input" />
              {showGroupDropdown && groups.length > 0 && (
                <div className="ff-menu ff-combobox__menu">
                  {filteredGroups.map(g => (
                    <button key={g} type="button" className="ff-menu__item" onClick={() => { setNewTimerGroup(g); setShowGroupDropdown(false); }}>{g}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="ff-swatch-row" role="group" aria-label="Timer colour">
            {colorOptions.map(color => (
              <button
                key={color}
                type="button"
                className="ff-swatch"
                aria-label={`Colour ${color}`}
                aria-pressed={newTimerColor === color}
                onClick={() => setNewTimerColor(color)}
                style={{ background: color }}
              />
            ))}
          </div>
          <div>
            <label htmlFor={sceneSelectId} className="ff-label">Immersive Scene (Optional)</label>
            <div className="ff-inline-fields">
              <Select id={sceneSelectId} value={newTimerScene} onChange={(e) => setNewTimerScene(e.target.value)} className="ff-input ff-select">
                {Object.entries(SCENES).map(([key, scene]) => (
                  <option key={key} value={key}>
                    {scene.name}
                  </option>
                ))}
              </Select>
              <IconButton label="Add new scene" className="ff-icon-btn--boxed" onClick={() => setShowCreateSceneModal(true)}>
                <Plus size={18} aria-hidden="true" />
              </IconButton>
            </div>
            <p className="ff-hint">{SCENES[newTimerScene]?.description || 'No immersive background'}</p>
          </div>
          <div className="ff-button-row">
            <Button block onClick={createTimer} disabled={!canCreate} icon={<Save size={16} aria-hidden="true" />}>Create Timer</Button>
            <Button block variant="secondary" onClick={cancelCreateTimer} icon={<X size={16} aria-hidden="true" />}>Cancel</Button>
          </div>
        </div>
      )}

      {groups.map(group => {
        const groupTimers = saved.filter(t => t.group === group);
        if (groupTimers.length === 0) return null;
        const isCollapsed = Boolean(collapsedGroups[group]);
        return (
          <div key={group} className="ff-group">
            <div className="ff-group__header">
              <button
                type="button"
                className="ff-group__toggle"
                aria-expanded={!isCollapsed}
                onClick={() => setCollapsedGroups(prev => ({ ...prev, [group]: !prev[group] }))}
              >
                {isCollapsed ? <ChevronRight size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
                <span>{group} ({groupTimers.length})</span>
              </button>
              {group !== 'Sequences' && (
                <IconButton label="Share Group" tone="accent" onClick={() => shareTimerGroup(group)}>
                  <Share size={16} aria-hidden="true" />
                </IconButton>
              )}
            </div>
            {!isCollapsed && (
              <ul className="ff-list">
                {groupTimers.map((savedTimer) => (
                  <li key={savedTimer.name} className="ff-list-item ff-timer-item">
                    <span className="ff-timer-item__swatch" style={{ background: savedTimer.color }} aria-hidden="true" />
                    <div className="ff-timer-item__body">
                      <div className="ff-timer-item__name">
                        {savedTimer.name}
                        {savedTimer.scene && savedTimer.scene !== 'none' && SCENES[savedTimer.scene] && (
                          <span title={SCENES[savedTimer.scene].name} style={{ display: 'inline-flex', marginLeft: 6, opacity: 0.75 }}>
                            {React.createElement(getSceneIcon(savedTimer.scene, SCENES[savedTimer.scene]), { size: 14, strokeWidth: 1.75, 'aria-label': SCENES[savedTimer.scene].name })}
                          </span>
                        )}
                      </div>
                      <div className="ff-hint">
                        {savedTimer.isSequence ? `${savedTimer.min} min • ${savedTimer.steps.length} steps` : `${savedTimer.duration} ${savedTimer.unit}`}
                      </div>
                    </div>
                    <div className="ff-timer-item__actions">
                      {activeFeatureTab === 'composite' && !savedTimer.isSequence && (
                        <IconButton label={`Add ${savedTimer.name} to routine`} className="ff-icon-btn--boxed" onClick={() => setSequence(prev => [...prev, savedTimer])}>
                          <Plus size={16} aria-hidden="true" />
                        </IconButton>
                      )}
                      <IconButton label={`Start ${savedTimer.name}`} className="ff-icon-btn--filled" onClick={() => startSavedTimer(savedTimer)}>
                        <Play size={16} aria-hidden="true" />
                      </IconButton>
                      <IconButton label={`Delete ${savedTimer.name}`} onClick={() => confirmDelete(savedTimer)}>
                        <Trash2 size={16} aria-hidden="true" />
                      </IconButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </Card>
  );
}
