import React from 'react';
import {
  CompactTimerVisualization,
  MinimalTimerVisualization,
  CardStackTimerVisualization,
  TimelineTimerVisualization
} from '../../components/TimerVisualizations';
import { PartyPopper, RotateCcw } from 'lucide-react';
import { Button } from '../../components/ui';
import '../../styles/ff-app.css';
import { formatTime } from '../../utils/formatters';
import useDialogFocus from '../../hooks/useDialogFocus';
import usePrefersReducedMotion from '../../hooks/usePrefersReducedMotion';

const CONFETTI_COLORS = ['var(--ff-accent)', 'var(--ff-success)', 'var(--ff-warning)', 'var(--ff-danger)', 'var(--ff-accent-ink, var(--ff-accent))'];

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
            background: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
            animationDelay: `${Math.random() * 0.5}s`,
            '--confetti-animation-duration': `${confettiActiveDuration + Math.random() * 2}s`
          }}
        />
      ))}

      <div className="ff-celebration">
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="celebration-title"
          aria-describedby="celebration-description"
          data-testid="celebration-dialog"
          className="ff-celebration__card"
        >
          <span className="ff-celebration__icon" aria-hidden="true">
            <PartyPopper size={32} strokeWidth={1.75} />
          </span>
          <div>
            <h2 id="celebration-title" className="ff-celebration__title">
              Well Done!
            </h2>
            <p id="celebration-description" className="ff-celebration__text">
              You completed your {completedSession?.type}!
            </p>
          </div>
          <div className="ff-celebration__stats">
            <div className="ff-celebration__label">Total Time</div>
            <div className="ff-celebration__time">
              {formatTime(completedSession?.totalSeconds || 0)}
            </div>
            {completedSession?.details && (
              <div className="ff-celebration__details">
                {completedSession.details}
              </div>
            )}
            {/* Render visualization preview for completed sequences */}
            {completedSession?.type === 'Sequence' && completedSession.sequence && (
              <div className="ff-celebration__sequence">
                <div style={{ fontWeight: 600 }}>
                  Sequence: {completedSession.name}
                </div>
                <ul className="ff-celebration__steps" style={{ marginBottom: timerVisualization !== 'default' ? 16 : 0 }}>
                  {completedSession.sequence.map((step, idx) => (
                    <li key={idx} className="ff-celebration__step">
                      <span className="ff-celebration__dot" style={{ background: step.color }} aria-hidden="true" />
                      <span className="ff-celebration__step-name">{step.name || 'Unnamed Step'}</span>
                      <span className="ff-celebration__step-time">{formatTime(step.duration)}</span>
                    </li>
                  ))}
                </ul>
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
          <div className="ff-celebration__actions">
            <Button variant="secondary" size="lg" data-autofocus onClick={dismissCelebration}>
              Done
            </Button>
            <Button size="lg" icon={<RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />} onClick={restartCompletedSession}>
              Start Again
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
