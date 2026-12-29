import React from 'react';
import { Play, Plus, X, Save, ChevronRight, Trash2, Share, ChevronUp, ChevronDown } from 'lucide-react';
import { getContrastColor, getTextOpacity, inputStyle } from '../../utils/colorContrast';
import { SCENES } from './scenes';

// "Your Timers": saved timers grouped in collapsible sections plus the create-timer form.
export default function TimerLibrarySection({ theme, activeMainTab, activeFeatureTab, timer, library, saved, shareTimerGroup }) {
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

  return (
    <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 15, marginBottom: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: theme.borderRadius,  marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <h2 style={{ fontSize: 18, margin: 0 }}>Your Timers</h2>
        <div style={{ display: 'flex', gap: 8, borderRadius: theme.borderRadius }}>
          <button
            onClick={() => setCollapsedGroups({})}
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: 'none',
              borderRadius: theme.borderRadius,
              padding: '6px 12px',
              color: getTextOpacity(theme, 0.6),
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 600
            }}
            title="Expand All"
          >
            <ChevronDown size={14} />
          </button>
          <button
            onClick={() => {
              const allGroups = {};
              groups.forEach(g => { allGroups[g] = true; });
              setCollapsedGroups(allGroups);
            }}
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: 'none',
              borderRadius: theme.borderRadius,
              padding: '6px 12px',
              color: getTextOpacity(theme, 0.6),
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 600
            }}
            title="Collapse All"
          >
            <ChevronUp size={14} />
          </button>
          {activeMainTab === 'timer' && (
            <button onClick={() => setShowCreateTimer(!showCreateTimer)} style={{ background: theme.accent, border: 'none', borderRadius: theme.borderRadius, padding: '8px 16px', color: getContrastColor(theme.accent), cursor: 'pointer', fontSize: 14, fontWeight: 600, display: 'flex', gap: 6 }}><Plus size={16} />Create</button>
          )}
        </div>
      </div>

    {showCreateTimer && (
      <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: theme.borderRadius, padding: 24, marginBottom: 24 }}>
        <input type="text" placeholder="Timer name" value={newTimerName} onChange={(e) => setNewTimerName(e.target.value)} style={{ ...inputStyle(theme.accent, theme.text, getTextOpacity(theme, 0.1), theme.borderRadius), marginBottom: 12 }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr',  borderRadius: theme.borderRadius, gap: 12, marginBottom: 12 }} className="grid-col-sm-3-to-1">
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="number"
              placeholder={newTimerUnit === 'min' ? 'Minutes' : 'Seconds'}
              value={newTimerMin}
              onChange={(e) => setNewTimerMin(Math.max(0, parseInt(e.target.value) || 0))}
              style={inputStyle(theme.accent, theme.text, getTextOpacity(theme, 0.1), theme.borderRadius)}
            />
            <select
              value={newTimerUnit}
              onChange={(e) => setNewTimerUnit(e.target.value)}
              style={{ background: 'rgba(255,255,255,0.05)', border: `1px solid ${getTextOpacity(theme, 0.1)}`, borderRadius: theme.borderRadius, padding: 12, color: theme.text, fontSize: 14, cursor: 'pointer' }}
            >
              <option value="min" style={{ background: theme.card }}>Min</option>
              <option value="sec" style={{ background: theme.card }}>Sec</option>
            </select>
          </div>
          <div style={{ position: 'relative' }}>
            <input type="text" placeholder="Group" value={newTimerGroup} onChange={(e) => setNewTimerGroup(e.target.value)} onFocus={() => setShowGroupDropdown(true)} onBlur={() => setTimeout(() => setShowGroupDropdown(false), 200)} style={inputStyle(theme.accent, theme.text, getTextOpacity(theme, 0.1), theme.borderRadius)} />
            {showGroupDropdown && groups.length > 0 && (
              <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4, background: theme.card, border: `1px solid ${getTextOpacity(theme, 0.1)}`, borderRadius: theme.borderRadius, maxHeight: 150, overflowY: 'auto', zIndex: 10, boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}>
                {filteredGroups.map(g => (
                  <button key={g} onClick={() => { setNewTimerGroup(g); setShowGroupDropdown(false); }} style={{ width: '100%', background: 'transparent', border: 'none', padding: '10px 12px', color: theme.text, textAlign: 'left', cursor: 'pointer', fontSize: 14 }} onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.05)'} onMouseLeave={(e) => e.target.style.background = 'transparent'}>{g}</button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, overflowX: 'auto', paddingBottom: 8 }}>
          {colorOptions.map(color => <button key={color} onClick={() => setNewTimerColor(color)} style={{ minWidth: 40, height: 40, borderRadius: theme.borderRadius, background: color, border: newTimerColor === color ? '3px solid white' : 'none', cursor: 'pointer', flexShrink: 0 }} />)}
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 12, color: getTextOpacity(theme, 0.6), marginBottom: 8, display: 'block' }}>Immersive Scene (Optional)</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <select value={newTimerScene} onChange={(e) => setNewTimerScene(e.target.value)} style={{ flex: 1, background: 'rgba(255,255,255,0.05)', border: `1px solid ${getTextOpacity(theme, 0.1)}`, borderRadius: theme.borderRadius, padding: 12, color: theme.text, fontSize: 14, cursor: 'pointer' }}>
              {Object.entries(SCENES).map(([key, scene]) => (
                <option key={key} value={key} style={{ background: theme.card }}>
                  {scene.emoji} {scene.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowCreateSceneModal(true)}
              style={{
                width: 44,
                height: 44,
                background: 'rgba(255,255,255,0.05)',
                border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                color: theme.text,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 18,
                fontWeight: 'bold'
              }}
              title="Add new scene"
            >
              +
            </button>
          </div>
          <div style={{ fontSize: 11, color: getTextOpacity(theme, 0.4), marginTop: 6 }}>
            {SCENES[newTimerScene].description || 'No immersive background'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={createTimer} disabled={!newTimerName || !newTimerMin} style={{ flex: 1, background: newTimerName && newTimerMin ? theme.accent : 'rgba(255,255,255,0.1)', border: 'none', borderRadius: theme.borderRadius, padding: 12, color: theme.text, cursor: newTimerName && newTimerMin ? 'pointer' : 'not-allowed', fontSize: 14, fontWeight: 600, opacity: newTimerName && newTimerMin ? 1 : 0.5 }}>
            <Save size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />Create Timer
          </button>
          <button onClick={cancelCreateTimer} style={{ flex: 1, background: 'rgba(255,255,255,0.05)', border: `1px solid ${getTextOpacity(theme, 0.1)}`, borderRadius: theme.borderRadius, padding: 12, color: getTextOpacity(theme, 0.6), cursor: 'pointer', fontSize: 14, fontWeight: 600 }}>
            <X size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />Cancel
          </button>
        </div>
      </div>
    )}

    {groups.map(group => {
      const groupTimers = saved.filter(t => t.group === group);
      if (groupTimers.length === 0) return null;
      const isCollapsed = collapsedGroups[group];
      return (
        <div key={group} style={{ marginBottom: 16 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: isCollapsed ? 0 : 12,
              padding: '8px 12px',
              background: 'rgba(255,255,255,0.03)',
              borderRadius: theme.borderRadius,
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
            onClick={() => setCollapsedGroups(prev => ({ ...prev, [group]: !prev[group] }))}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {isCollapsed ? <ChevronRight size={16} color={theme.accent} /> : <ChevronDown size={16} color={theme.accent} />}
              <div style={{ fontSize: 12, fontWeight: 600, color: getTextOpacity(theme, 0.7), textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {group} ({groupTimers.length})
              </div>
            </div>
            {group !== 'Sequences' && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  shareTimerGroup(group);
                }}
                style={{
                  border: 'none',
                  borderRadius: theme.borderRadius,
                  padding: 8,
                  color: theme.accent,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'transparent'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = `${theme.accent}20`;
                  e.currentTarget.style.transform = 'scale(1.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.transform = 'scale(1)';
                }}
                title="Share Group"
              >
                <Share size={16} />
              </button>
            )}
          </div>
          {!isCollapsed && groupTimers.map((timer) => (
            <div key={timer.name} style={{ background: 'rgba(255,255,255,0.05)', border: `1px solid ${getTextOpacity(theme, 0.1)}`, borderRadius: theme.borderRadius, padding: 20, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ width: 6, height: 40, borderRadius: theme.borderRadius, background: timer.color, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: '120px' }}>
                <div style={{ fontWeight: 600, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {timer.name}
                  {timer.scene && timer.scene !== 'none' && SCENES[timer.scene] && (
                    <span style={{ fontSize: 16 }} title={SCENES[timer.scene].name}>{SCENES[timer.scene].emoji}</span>
                  )}
                </div>
                <div style={{ fontSize: 14, color: getTextOpacity(theme, 0.5) }}>
                  {timer.isSequence ? `${timer.min} min • ${timer.steps.length} steps` : `${timer.duration} ${timer.unit}`}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0, marginTop: window.innerWidth <= 480 ? 8 : 0 }}>
                {activeFeatureTab === 'composite' && !timer.isSequence && <button onClick={() => setSequence(prev => [...prev, timer])} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: theme.borderRadius, padding: '8px 12px', color: theme.text, cursor: 'pointer' }}><Plus size={16} /></button>}
                <button onClick={() => startSavedTimer(timer)} style={{ background: theme.accent, border: 'none', borderRadius: theme.borderRadius, padding: '8px 12px', color: getContrastColor(theme.accent), cursor: 'pointer' }}><Play size={16} /></button>
                <button onClick={() => confirmDelete(timer)} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', borderRadius: theme.borderRadius, padding: '8px 12px', color: getTextOpacity(theme, 0.5), cursor: 'pointer' }}><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
      );
    })}
    </div>
  );
}
