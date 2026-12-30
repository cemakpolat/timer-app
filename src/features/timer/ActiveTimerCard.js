import React, { useEffect, useRef } from 'react';
import { Pause, Play, RotateCcw, X, Repeat } from 'lucide-react';
import {
  CompactTimerVisualization,
  MinimalTimerVisualization,
  CardStackTimerVisualization,
  TimelineTimerVisualization
} from '../../components/TimerVisualizations';
import { getTextOpacity } from '../../utils/colorContrast';
import { Button, IconButton } from '../../components/ui';
import { formatTime } from '../../utils/formatters';
import { SCENES } from './scenes';
import { getSceneIcon } from '../../components/ui/icons';
import useTimerAnnouncements from './useTimerAnnouncements';
import { useDesign } from '../../design/DesignContext';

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
  const { label } = useDesign();

  const toggleLabel = isRunning ? 'Pause timer' : 'Resume timer';
  const progress = currentStepTotalTime > 0 ? Math.min(1, Math.max(0, time / currentStepTotalTime)) : 0;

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
            {React.createElement(getSceneIcon(activeScene, SCENES[activeScene]), { size: 22, strokeWidth: 1.75, color: SCENES[activeScene].accent, 'aria-hidden': true })}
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
          <section aria-label="Active timer" className={`ff-card ff-active-timer${showWarning ? ' ff-active-timer--warning' : ''}`} style={{ minHeight: (timerVisualization === 'compact' || mode === 'stopwatch') ? 'auto' : undefined }}>
            {mode !== 'stopwatch' && (
              <IconButton label="Repeat timer" title={repeatEnabled ? 'Repeat on' : 'Repeat off'} pressed={!!repeatEnabled} className="ff-active-timer__corner" onClick={() => setRepeatEnabled(!repeatEnabled)}>
                <Repeat size={18} aria-hidden="true" />
              </IconButton>
            )}
            <div className="ff-active-timer__body">
              {/* Timer Visualization */}
              {timerVisualization === 'default' && (
                <>
                  {mode === 'stopwatch' && (
                    <div className="ff-active-timer__digits ff-timer-digits">{formatTime(time)}</div>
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
                    <div className="ff-ring">
                      <svg className="ff-ring__svg" viewBox="0 0 100 100" aria-hidden="true">
                        <circle className="ff-ring__track" cx="50" cy="50" r="47" pathLength="100" />
                        <circle className="ff-ring__value" cx="50" cy="50" r="47" pathLength="100" style={{ strokeDashoffset: 100 - progress * 100 }} />
                      </svg>
                      <div className="ff-active-timer__digits ff-timer-digits" style={{ color: showWarning ? 'var(--ff-danger)' : undefined, animation: showWarning ? 'pulseTimer 1s ease-in-out infinite' : 'none', filter: showCritical ? 'drop-shadow(0 0 30px var(--ff-danger))' : 'none' }}>{formatTime(time)}</div>
                      {mode === 'interval' && rounds > 0 && (
                        <div className="ff-ring__caption">Round {currentRound} of {rounds}</div>
                      )}
                    </div>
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
                    <div className="ff-active-timer__digits ff-timer-digits" style={{ color: showWarning ? 'var(--ff-danger)' : undefined, animation: showWarning ? 'pulseTimer 1s ease-in-out infinite' : 'none', filter: showCritical ? 'drop-shadow(0 0 30px var(--ff-danger))' : 'none' }}>{formatTime(time)}</div>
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
              <div className="ff-control-row ff-active-timer__controls">
                <IconButton label="Restart timer" className="ff-icon-btn--boxed ff-icon-btn--lg" onClick={restartTimer}>
                  <RotateCcw size={20} aria-hidden="true" />
                </IconButton>
                <Button
                  ref={toggleButtonRef}
                  size="lg"
                  className="ff-control-row__primary"
                  onClick={toggleRunning}
                  aria-label={toggleLabel}
                  title={toggleLabel}
                  icon={isRunning ? <Pause size={22} aria-hidden="true" /> : <Play size={22} aria-hidden="true" />}
                >
                  {label(isRunning ? 'timer.pause' : 'timer.resume')}
                </Button>
                <IconButton label="Stop timer" className="ff-icon-btn--boxed ff-icon-btn--lg" onClick={cancelTimer}>
                  <X size={20} aria-hidden="true" />
                </IconButton>
              </div>
            </div>
          </section>
        )}
    </>
  );
}
