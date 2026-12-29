import React, { useEffect, useRef } from 'react';
import { Trophy, Sparkles, Target, Mail, MailOpen, History, X, CircleCheck } from 'lucide-react';
import { getAchievementIcon, getChallengeIcon, getInsightIcon } from '../ui/icons';
import { getContrastColor, getTextOpacity } from '../../utils/colorContrast';

/**
 * AchievementsPanel Component
 * Displays achievements, daily challenges, time capsule, and data export/import
 * 
 * Props:
 * - theme: Current theme object
 * - ACHIEVEMENTS: Array of achievement definitions
 * - achievements: Array of unlocked achievement IDs
 * - getSmartSuggestions: Function to get smart suggestions
 * - dailyChallenge: Current daily challenge object
 * - timeCapsules: Array of time capsule messages
 * - showCapsuleInput: Boolean to show/hide capsule input
 * - capsuleMessage: String content of capsule message being written
 * - history: Array of completed timer history entries
 * - setShowCapsuleInput: Function to toggle capsule input
 * - setCapsuleMessage: Function to update capsule message
 * - createTimeCapsule: Function to create and save capsule
 * - exportData: Function to export all data
 * - importData: Function to import data from file
 * - setHistory: Function to update history
 * - formatDate: Function to format dates
 * - onClose: Optional; closes the panel (close button and Escape). Focus moves to the
 *   heading when the panel opens and returns to the opener when it closes.
 */
function AchievementsPanel({
  theme,
  ACHIEVEMENTS = [],
  achievements = [],
  getSmartSuggestions = () => [],
  dailyChallenge,
  timeCapsules,
  showCapsuleInput,
  capsuleMessage,
  history,
  setShowCapsuleInput,
  setCapsuleMessage,
  createTimeCapsule,
  exportData,
  importData,
  setHistory,
  formatDate,
  onClose,
}) {
  const headingRef = useRef(null);
  const sectionRef = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    const section = sectionRef.current;
    headingRef.current?.focus({ preventScroll: true });
    return () => {
      // Return focus to whatever opened the panel unless the user has already moved it elsewhere
      const active = document.activeElement;
      const focusLost = !active || active === document.body || !active.isConnected || Boolean(section?.contains(active));
      if (focusLost && opener && opener !== document.body && opener.isConnected) opener.focus();
    };
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape' && typeof onClose === 'function') {
      event.stopPropagation();
      onClose();
    }
  };

  const unlockedCount = ACHIEVEMENTS.filter((ach) => achievements.includes(ach.id)).length;
  const challengeProgress = dailyChallenge?.progress || 0;
  const challengeTarget = dailyChallenge?.target || 0;
  const pendingCapsules = timeCapsules?.filter(c => !c.opened).length || 0;

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape closes the panel from any control inside it
    <section ref={sectionRef} aria-labelledby="achievements-panel-title" onKeyDown={handleKeyDown}>
      {/* Achievements */}
      <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 15, marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 20 }}>
          <h2 id="achievements-panel-title" ref={headingRef} tabIndex={-1} style={{ fontSize: 18, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Trophy size={18} aria-hidden="true" /> Achievements
          </h2>
          {typeof onClose === 'function' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close achievements"
              title="Close"
              style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: theme.borderRadius, width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.text, cursor: 'pointer' }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: getTextOpacity(theme, 0.7) }}>
          {unlockedCount} of {ACHIEVEMENTS.length} unlocked
        </p>
        <ul aria-label="Achievements" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
          {ACHIEVEMENTS.map(ach => {
            const isUnlocked = achievements.includes(ach.id);
            return (
              <li key={ach.id} style={{ padding: 16, background: isUnlocked ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.03)', borderRadius: theme.borderRadius, textAlign: 'center', border: isUnlocked ? `2px solid ${theme.accent}40` : 'none', transition: 'all 0.3s' }}>
                <div aria-hidden="true" style={{ width: 48, height: 48, margin: '0 auto 10px', display: 'grid', placeItems: 'center', borderRadius: 16, color: isUnlocked ? theme.accent : getTextOpacity(theme, 0.45), background: isUnlocked ? `${theme.accent}24` : 'rgba(127,127,127,0.1)' }}>
                  {React.createElement(getAchievementIcon(ach.id), { size: 24, strokeWidth: 1.75 })}
                </div>
                <h3 style={{ fontSize: 13, fontWeight: 600, margin: '0 0 4px', color: isUnlocked ? theme.text : getTextOpacity(theme, 0.75) }}>
                  {ach.name}
                  <span className="sr-only">{isUnlocked ? ' (unlocked)' : ' (locked)'}</span>
                </h3>
                <div style={{ fontSize: 11, color: getTextOpacity(theme, 0.5) }}>{ach.description}</div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Smart Insights */}
      {(() => {
        const suggestions = getSmartSuggestions();
        if (suggestions.length === 0) return null;

        return (
          <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 15, marginTop: 24 }}>
            <h2 style={{ fontSize: 18, margin: 0, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} aria-hidden="true" /> Your Insights
            </h2>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {suggestions.map((sug, idx) => (
                <li key={idx} style={{ padding: 16, background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius, display: 'flex', alignItems: 'center', gap: 12 }}>
                  {React.createElement(getInsightIcon(sug.kind), { size: 20, strokeWidth: 1.75, 'aria-hidden': true, style: { flex: 'none', color: theme.accent } })}
                  <div style={{ fontSize: 14, color: getTextOpacity(theme, 0.9) }}>{sug.text}</div>
                </li>
              ))}
            </ul>
          </div>
        );
      })()}

      {/* Daily Challenge */}
      <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 15, marginTop: 24 }}>
        <h2 style={{ fontSize: 18, margin: 0, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Target size={18} aria-hidden="true" /> Daily Challenge
        </h2>
        <div style={{ padding: 20, background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius, border: dailyChallenge?.progress >= dailyChallenge?.target ? `2px solid ${theme.accent}` : 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <div aria-hidden="true" style={{ width: 48, height: 48, flex: 'none', display: 'grid', placeItems: 'center', borderRadius: 16, color: theme.accent, background: `${theme.accent}24` }}>
              {React.createElement(getChallengeIcon(dailyChallenge?.type), { size: 24, strokeWidth: 1.75 })}
            </div>
            <div style={{ flex: 1 }}>
              <div id="daily-challenge-text" style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>{dailyChallenge?.text || 'No challenge today'}</div>
              <div style={{ fontSize: 14, color: getTextOpacity(theme, 0.6) }}>
                Progress: {challengeProgress} / {challengeTarget}
                {challengeTarget > 0 && challengeProgress >= challengeTarget && <CircleCheck size={14} role="img" aria-label="completed" style={{ marginLeft: 6, verticalAlign: -2, color: theme.accent }} />}
              </div>
            </div>
          </div>
          <div
            role="progressbar"
            aria-labelledby="daily-challenge-text"
            aria-valuemin={0}
            aria-valuemax={challengeTarget || 1}
            aria-valuenow={Math.min(challengeProgress, challengeTarget || 1)}
            aria-valuetext={`${challengeProgress} of ${challengeTarget}`}
            style={{ width: '100%', height: 8, background: 'rgba(255,255,255,0.1)', borderRadius: theme.borderRadius, overflow: 'hidden' }}
          >
            <div style={{ width: `${Math.min(100, (challengeProgress / (challengeTarget || 1)) * 100)}%`, height: '100%', background: theme.accent, transition: 'width 0.3s' }} />
          </div>
        </div>
      </div>

      {/* Time Capsule */}
      <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 15, marginTop: 24 }}>
        <h2 style={{ fontSize: 18, margin: 0, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Mail size={18} aria-hidden="true" /> Time Capsule
        </h2>
        <div id="time-capsule-hint" style={{ marginBottom: 16, fontSize: 14, color: getTextOpacity(theme, 0.7) }}>
          Write a message to your future self. You'll see it in 30 days!
        </div>
        {!showCapsuleInput ? (
          <button
            type="button"
            onClick={() => setShowCapsuleInput(true)}
            style={{ width: '100%', background: theme.accent, border: 'none', borderRadius: theme.borderRadius, padding: 16, color: getContrastColor(theme.accent), cursor: 'pointer', fontSize: 14, fontWeight: 600 }}
          >
            <Mail size={16} aria-hidden="true" style={{ marginRight: 8, verticalAlign: -3 }} />Create Time Capsule
          </button>
        ) : (
          <div>
            <label htmlFor="time-capsule-message" className="sr-only">Message to your future self</label>
            <textarea
              id="time-capsule-message"
              // eslint-disable-next-line jsx-a11y/no-autofocus -- the user just asked to write a capsule
              autoFocus
              aria-describedby="time-capsule-hint"
              value={capsuleMessage}
              onChange={(e) => setCapsuleMessage(e.target.value)}
              placeholder="Write your message here..."
              style={{ width: '100%', minHeight: 100, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: theme.borderRadius, padding: 16, color: theme.text, fontSize: 14, fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box' }}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button
                type="button"
                onClick={createTimeCapsule}
                disabled={!capsuleMessage.trim()}
                style={{ flex: 1, background: theme.accent, border: 'none', borderRadius: theme.borderRadius, padding: 12, color: getContrastColor(theme.accent), cursor: capsuleMessage.trim() ? 'pointer' : 'not-allowed', fontSize: 14, fontWeight: 600, opacity: capsuleMessage.trim() ? 1 : 0.5 }}
              >
                Send to Future
              </button>
              <button
                type="button"
                onClick={() => { setShowCapsuleInput(false); setCapsuleMessage(''); }}
                style={{ flex: 1, background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: theme.borderRadius, padding: 12, color: theme.text, cursor: 'pointer', fontSize: 14, fontWeight: 600 }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
        {pendingCapsules > 0 && (
          <div style={{ marginTop: 16, padding: 12, background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius, fontSize: 13, color: getTextOpacity(theme, 0.6), display: 'flex', alignItems: 'center', gap: 8 }}>
            <MailOpen size={16} strokeWidth={1.75} aria-hidden="true" style={{ flex: 'none', color: theme.accent }} />You have {pendingCapsules} unopened capsule{pendingCapsules > 1 ? 's' : ''} waiting
          </div>
        )}
      </div>

      {/* Backup & Restore moved to Settings - removed here */}

      {/* History Log (hidden for now) */}
      <div style={{ display: 'none', background: theme.card, borderRadius: theme.borderRadius, padding: 15, marginTop: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <History size={18} aria-hidden="true" /> Recent History
          </h2>
          {history?.length > 0 && (
            <button 
              onClick={() => setHistory([])} 
              style={{ background: 'transparent', border: 'none', color: getTextOpacity(theme, 0.5), cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
            >
              Clear
            </button>
          )}
        </div>
        {!history || history.length === 0 ? (
          <div style={{ color: getTextOpacity(theme, 0.5), fontSize: 14, textAlign: 'center', padding: 20 }}>
            No recently completed timers.
          </div>
        ) : (
          <div>
            {history.map(entry => (
              <div key={entry.id} style={{ padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flexGrow: 1, minWidth: '150px' }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{entry.name || entry.type}</div>
                  <div style={{ fontSize: 12, color: getTextOpacity(theme, 0.5) }}>{entry.details}</div>
                </div>
                <div style={{ fontSize: 12, color: getTextOpacity(theme, 0.3), flexShrink: 0, marginTop: typeof window !== 'undefined' && window.innerWidth <= 480 ? 4 : 0 }}>
                  {formatDate(entry.completedAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default AchievementsPanel;
