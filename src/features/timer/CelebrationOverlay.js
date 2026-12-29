import React from 'react';
import {
  CompactTimerVisualization,
  MinimalTimerVisualization,
  CardStackTimerVisualization,
  TimelineTimerVisualization
} from '../../components/TimerVisualizations';
import { getContrastColor, getTextOpacity } from '../../utils/colorContrast';
import { formatTime } from '../../utils/formatters';
import useDialogFocus from '../../hooks/useDialogFocus';
import usePrefersReducedMotion from '../../hooks/usePrefersReducedMotion';

// Confetti + "Well Done!" screen shown after a timer, interval or sequence completes.
export default function CelebrationOverlay({ theme, timer, timerVisualization }) {
  const {
    completedSession,
    confettiActiveDuration,
    dismissCelebration,
    restartCompletedSession,
    showCelebration,
  } = timer;
  const isVisible = !!(showCelebration && confettiActiveDuration > 0);
  const dialogRef = useDialogFocus({ isOpen: isVisible, onClose: dismissCelebration });
  const prefersReducedMotion = usePrefersReducedMotion();

  if (!isVisible) {
    return null;
  }

  return (
    <>
      {!prefersReducedMotion && [...Array(50)].map((_, i) => (
        <div
          key={i}
          className="confetti"
          aria-hidden="true"
          style={{
            left: `${Math.random() * 100}%`,
            background: ['#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'][Math.floor(Math.random() * 7)],
            animationDelay: `${Math.random() * 0.5}s`,
            '--confetti-animation-duration': `${confettiActiveDuration + Math.random() * 2}s`
          }}
        />
      ))}

      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }}>
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="celebration-title" aria-describedby="celebration-description" data-testid="celebration-dialog" style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 48, maxWidth: 500, width: '90%', textAlign: 'center' }}>
          <div aria-hidden="true" style={{ fontSize: 64, marginBottom: 16 }}>🎉</div>
          <h2 id="celebration-title" style={{ fontSize: 32, fontWeight: 700, marginBottom: 16, margin: 0 }}>
            Well Done!
          </h2>
          <p id="celebration-description" style={{ fontSize: 18, color: getTextOpacity(theme, 0.7), marginBottom: 32 }}>
            You completed your {completedSession?.type}!
          </p>
          <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius, padding: 24, marginBottom: 32 }}>
            <div style={{ fontSize: 14, color: getTextOpacity(theme, 0.7), marginBottom: 8 }}>Total Time</div>
            <div style={{ fontSize: 48, fontWeight: 700, color: theme.accent }}>
              {formatTime(completedSession?.totalSeconds || 0)}
            </div>
            {completedSession?.details && (
              <div style={{ fontSize: 14, color: getTextOpacity(theme, 0.5), marginTop: 8 }}>
                {completedSession.details}
              </div>
            )}
            {/* Render visualization preview for completed sequences */}
            {completedSession?.type === 'Sequence' && completedSession.sequence && (
              <div style={{ marginTop: 24, borderTop: '1px solid rgba(255,255,255,0.1)', borderRadius: theme.borderRadius,  paddingTop: 24 }}>
                <div style={{ fontSize: 16, fontWeight: 600, color: theme.text, marginBottom: 16,  borderRadius: theme.borderRadius, textAlign: 'center' }}>
                  Sequence: {completedSession.name}
                </div>
                {/* Debug: Show sequence data */}
                <div style={{ background: 'rgba(255,0,0,0.1)', padding: 10, marginBottom: 16, borderRadius: theme.borderRadius, fontSize: 12, color: 'red', border: '1px solid red' }}>
                  Debug: Sequence data - {JSON.stringify(completedSession.sequence, null, 2)}
                </div>
                {/* Always show step names list */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',  borderRadius: theme.borderRadius, gap: 16, maxWidth: 400, margin: '0 auto', marginBottom: 24 }}>
                  {/* Left: Progress Dots */}
                  <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column',  borderRadius: theme.borderRadius, gap: 4 }}>
                    {completedSession.sequence.map((step, idx) => (
                      <div key={idx} style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: step.color,
                        opacity: 0.8,
                        transition: 'all 0.3s ease'
                      }} />
                    ))}
                  </div>
                  {/* Right: All Step Names */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, borderRadius: theme.borderRadius,  }}>
                    {completedSession.sequence.map((step, idx) => (
                      <div key={idx} style={{
                        fontSize: 13,
                        fontWeight: 500,
                        color: step.color,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        justifyContent: 'space-between'
                      }}>
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{step.name || 'Unnamed Step'}</span>
                        <span style={{ fontSize: 11, color: getTextOpacity(theme, 0.5), flexShrink: 0 }}>{formatTime(step.duration)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {/* Show visualization based on type */}
                {timerVisualization !== 'default' && (
                  (() => {
                    const Viz = timerVisualization === 'compact' ? CompactTimerVisualization :
                      timerVisualization === 'minimal' ? MinimalTimerVisualization :
                      timerVisualization === 'cardStack' ? CardStackTimerVisualization :
                      timerVisualization === 'timeline' ? TimelineTimerVisualization :
                      CompactTimerVisualization;
                  
                    // For compact/minimal, show visualization for each step
                    if (timerVisualization === 'compact' || timerVisualization === 'minimal') {
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                          {completedSession.sequence.map((step, idx) => (
                            <div key={idx} style={{ opacity: 1 }}>
                              <Viz
                                time={step.duration}
                                totalTime={step.duration}
                                sequence={completedSession.sequence}
                                currentStep={idx}
                                mode={'sequence'}
                                theme={theme}
                                isRunning={false}
                                currentRound={null}
                                rounds={null}
                              />
                            </div>
                          ))}
                        </div>
                      );
                    }
                  
                    // For cardStack/timeline, show full visualization
                    return (
                      <div style={{ maxWidth: 420, margin: '0 auto' }}>
                        <Viz
                          time={completedSession.sequence[completedSession.sequence.length - 1].duration}
                          totalTime={completedSession.sequence[completedSession.sequence.length - 1].duration}
                          sequence={completedSession.sequence}
                          currentStep={completedSession.sequence.length - 1}
                          mode={'sequence'}
                          theme={theme}
                          isRunning={false}
                          currentRound={null}
                          rounds={null}
                        />
                      </div>
                    );
                  })()
                )}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button
              type="button"
              data-autofocus
              onClick={dismissCelebration}
              style={{ flex: 1, background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: theme.borderRadius, padding: '20px', color: theme.text, cursor: 'pointer', fontSize: 16, fontWeight: 600 }}
            >
              Done
            </button>
            <button
              type="button"
              onClick={restartCompletedSession}
              style={{ flex: 1, background: theme.accent, border: 'none', borderRadius: theme.borderRadius, padding: '20px', color: getContrastColor(theme.accent), cursor: 'pointer', fontSize: 16, fontWeight: 600 }}
            >
              Start Again
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
