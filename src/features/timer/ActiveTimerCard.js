import React, { useEffect, useRef } from 'react';
import { Pause, Play, RotateCcw, X, Repeat } from 'lucide-react';
import {
  CompactTimerVisualization,
  MinimalTimerVisualization,
  CardStackTimerVisualization,
  TimelineTimerVisualization
} from '../../components/TimerVisualizations';
import { getTextOpacity } from '../../utils/colorContrast';
import { formatTime } from '../../utils/formatters';
import { SCENES } from './scenes';
import useTimerAnnouncements from './useTimerAnnouncements';

// Scene badge and the running timer card with its pause/restart/cancel/repeat controls.
export default function ActiveTimerCard({ theme, timer, timerVisualization, repeatEnabled, setRepeatEnabled }) {
  const {
    activeScene,
    cancelTimer,
    currentRound,
    currentStep,
    currentStepTotalTime,
    isActive,
    isRunning,
    isTransitioning,
    mode,
    restartTimer,
    rounds,
    sequence,
    showCelebration,
    showCritical,
    showWarning,
    time,
    toggleRunning,
  } = timer;

  useTimerAnnouncements({ isActive, isRunning, time, mode, showCelebration });

  const toggleLabel = isRunning ? 'Pause timer' : 'Resume timer';

  // Starting a timer unmounts the start controls; keep keyboard focus on the timer controls
  const toggleButtonRef = useRef(null);
  const wasActiveRef = useRef(isActive);
  useEffect(() => {
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (wasActive === isActive) return;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    if (isActive) {
      toggleButtonRef.current?.focus();
    } else {
      // Stopped: the controls are gone, so continue from the start of the main content
      document.getElementById('main-content')?.focus();
    }
  }, [isActive]);

  return (
    <>
    {isActive && activeScene !== 'none' && SCENES[activeScene] && (
          <div style={{
            background: 'rgba(0,0,0,0.3)',
            backdropFilter: 'blur(10px)',
            borderRadius: theme.borderRadius,
            padding: '12px 20px',
            marginBottom: 16,
            textAlign: 'center',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            margin: '0 auto 16px',
            border: `1px solid ${SCENES[activeScene].accent}40`,
            transition: 'all 0.5s ease-in-out',
            opacity: isTransitioning ? 0.5 : 1
          }}>
            <span style={{ fontSize: 24 }}>{SCENES[activeScene].emoji}</span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: SCENES[activeScene].accent }}>
                {SCENES[activeScene].name}
              </div>
              <div style={{ fontSize: 11, color: getTextOpacity(theme, 0.5) }}>
                Immersive scene active
              </div>
            </div>
          </div>
        )}
        {isActive && (
          <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: timerVisualization === 'compact' || mode === 'stopwatch' ? '12px' : '15px', marginBottom: 32, textAlign: 'center', position: 'relative', display: 'flex', gap: timerVisualization === 'default' ? 32 : 12, alignItems: 'stretch', flexDirection: 'row', minHeight: (timerVisualization === 'compact' || mode === 'stopwatch') ? 'auto' : '200px' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minWidth: 0 }}>
              {/* Timer Visualization */}
              {timerVisualization === 'default' && (
                <>
                  {mode === 'stopwatch' && (
                    <div style={{ fontSize: 64, fontWeight: 700, color: theme.text, fontFamily: '"SF Mono", "Monaco", "Inconsolata", "Roboto Mono", monospace', letterSpacing: '0.5px' }}>{formatTime(time)}</div>
                  )}
                  {mode === 'sequence' && (
                    <>
                      {/* Show current step info for sequences */}
                      {sequence.length > 0 && (
                        <div style={{ fontSize: 16, color: getTextOpacity(theme, 0.7), marginTop: 8 }}>
                          Step {currentStep + 1} of {sequence.length}: {sequence[currentStep]?.name || 'Unknown'}
                        </div>
                      )}
                    </>
                  )}
                  {mode !== 'stopwatch' && mode !== 'sequence' && (
                    <>
                      <div style={{ fontSize: 64, fontWeight: 700, color: showWarning ? '#ef4444' : theme.text, animation: showWarning ? 'pulseTimer 1s ease-in-out infinite' : 'none', filter: showCritical ? 'drop-shadow(0 0 30px #ef4444)' : 'none', fontFamily: '"SF Mono", "Monaco", "Inconsolata", "Roboto Mono", monospace', letterSpacing: '0.5px' }}>{formatTime(time)}</div>
                    </>
                  )}
                </>
              )}

              {timerVisualization === 'compact' && (
                  <CompactTimerVisualization
                  time={time}
                  totalTime={currentStepTotalTime}
                  sequence={sequence}
                  currentStep={currentStep}
                  mode={mode}
                  theme={theme}
                  isRunning={isRunning}
                  currentRound={currentRound}
                  rounds={rounds}
                />
              )}

              {timerVisualization === 'minimal' && (
                <MinimalTimerVisualization
                  time={time}
                  totalTime={currentStepTotalTime}
                  sequence={sequence}
                  currentStep={currentStep}
                  mode={mode}
                  theme={theme}
                  isRunning={isRunning}
                  currentRound={currentRound}
                  rounds={rounds}
                />
              )}

              {timerVisualization === 'cardStack' && (
                <CardStackTimerVisualization
                  time={time}
                  totalTime={currentStepTotalTime}
                  sequence={sequence}
                  currentStep={currentStep}
                  mode={mode}
                  theme={theme}
                  isRunning={isRunning}
                  currentRound={currentRound}
                  rounds={rounds}
                />
              )}

              {timerVisualization === 'timeline' && (
                <TimelineTimerVisualization
                  time={time}
                  totalTime={currentStepTotalTime}
                  sequence={sequence}
                  currentStep={currentStep}
                  mode={mode}
                  theme={theme}
                  isRunning={isRunning}
                  currentRound={currentRound}
                  rounds={rounds}
                />
              )}

              {/* Compact Default Layout: Dots | Current Info | Steps */}
              {timerVisualization === 'default' && mode === 'sequence' && sequence.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 12, marginTop: 12 }}>
                  {/* Left: Progress Dots */}
                  <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center', minWidth: 30 }}>
                    {sequence.map((step, idx) => (
                      <div key={idx} style={{
                        width: idx === currentStep ? 8 : 4,
                        height: idx === currentStep ? 8 : 4,
                        borderRadius: '50%',
                        background: idx === currentStep ? theme.accent : idx < currentStep ? getTextOpacity(theme, 0.4) : getTextOpacity(theme, 0.2),
                        border: idx === currentStep ? `1px solid ${theme.accent}80` : 'none',
                        boxShadow: idx === currentStep ? `0 0 6px ${theme.accent}60` : 'none',
                        transition: 'all 0.3s ease'
                      }} />
                    ))}
                  </div>

                  {/* Center: Timer */}
                  <div style={{ flex: 1, textAlign: 'center' }}>
                    <div style={{ fontSize: 64, fontWeight: 700, color: showWarning ? '#ef4444' : theme.text, animation: showWarning ? 'pulseTimer 1s ease-in-out infinite' : 'none', filter: showCritical ? 'drop-shadow(0 0 30px #ef4444)' : 'none', fontFamily: '"SF Mono", "Monaco", "Inconsolata", "Roboto Mono", monospace', letterSpacing: '0.5px' }}>{formatTime(time)}</div>
                  </div>

                  {/* Right: Step Names */}
                  <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start', minWidth: 100, maxWidth: 120 }}>
                    {sequence.map((step, idx) => (
                      <div key={idx} style={{
                        fontSize: idx === currentStep ? 13 : 11,
                        fontWeight: idx === currentStep ? 600 : 400,
                        color: idx === currentStep ? theme.text : idx < currentStep ? getTextOpacity(theme, 0.4) : getTextOpacity(theme, 0.2),
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        transition: 'all 0.3s ease',
                        lineHeight: 1.2
                      }}>
                        {step.name}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button ref={toggleButtonRef} onClick={toggleRunning} aria-label={toggleLabel} title={toggleLabel} style={{ background: 'transparent', border: 'none', borderRadius: theme.borderRadius, padding: '12px', color: theme.text, cursor: 'pointer', fontSize: 14, fontWeight: 600, display: 'flex', gap: 6, transition: 'all 0.1s ease' }} className='animate-button-press'><span aria-hidden="true" style={{ display: 'flex', alignItems: 'center' }}>{isRunning ? <Pause size={18} /> : <Play size={18} />}</span></button>
                <button onClick={restartTimer} aria-label="Restart timer" title="Restart timer" style={{ background: 'transparent', border: 'none', borderRadius: theme.borderRadius, padding: '12px', color: theme.text, cursor: 'pointer', fontSize: 14, fontWeight: 600, display: 'flex', gap: 6, transition: 'all 0.1s ease' }} className='animate-button-press'><span aria-hidden="true" style={{ display: 'flex', alignItems: 'center' }}><RotateCcw size={18} /></span></button>
                <button onClick={cancelTimer} aria-label="Stop timer" title="Stop timer" style={{ background: 'transparent', border: 'none', borderRadius: theme.borderRadius, padding: '12px', color: theme.text, cursor: 'pointer', fontSize: 14, fontWeight: 600, display: 'flex', gap: 6, transition: 'all 0.1s ease' }} className='animate-button-press'><span aria-hidden="true" style={{ display: 'flex', alignItems: 'center' }}><X size={18} /></span></button>
                {mode !== 'stopwatch' && (
                  <button onClick={() => setRepeatEnabled(!repeatEnabled)} aria-label="Repeat timer" aria-pressed={!!repeatEnabled} title={repeatEnabled ? 'Repeat on' : 'Repeat off'} style={{ background: repeatEnabled ? getTextOpacity(theme, 0.15) : 'transparent', border: 'none', borderRadius: theme.borderRadius, padding: '12px', color: repeatEnabled ? theme.accent : getTextOpacity(theme, 0.7), cursor: 'pointer', fontSize: 14, fontWeight: 600, display: 'flex', gap: 6, transition: 'all 0.1s ease' }} className='animate-button-press'><span aria-hidden="true" style={{ display: 'flex', alignItems: 'center' }}><Repeat size={16} /></span></button>
                )}
              </div>
            </div>
          </div>
        )}
    </>
  );
}
