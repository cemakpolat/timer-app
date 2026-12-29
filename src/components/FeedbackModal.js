import React, { useState } from 'react';
import { useModal } from '../context/ModalContext';
import { X, Send, Lightbulb } from 'lucide-react';
import { logger } from '../utils/logger';
import useDialogFocus from '../hooks/useDialogFocus';
import { getContrastColor, getTextOpacity } from '../utils/colorContrast';

/**
 * Modal for submitting feedback and suggestions
 */
const FeedbackModal = ({ theme, onClose }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [borderFeedback, setBorderFeedback] = useState('');
  const [intervalTimerSettings, setIntervalTimerSettings] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null); // 'success' or 'error'

  const { alert } = useModal();
  const dialogRef = useDialogFocus({ onClose });

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!suggestion.trim()) {
      await alert('Please enter your suggestion');
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus(null);

    try {
      // Create mailto link as backend fallback
      const subject = encodeURIComponent('Suggestion');
      const body = encodeURIComponent(
        `Name: ${name || 'Anonymous'}\nEmail: ${email || 'Not provided'}\n\nBorder Feedback:\n${borderFeedback || 'Not provided'}\n\nInterval Timer Settings:\n${intervalTimerSettings || 'Not provided'}\n\nSuggestion:\n${suggestion}`
      );

      // Open mailto link (fallback)
      window.location.href = `mailto:suggestion@support.local?subject=${subject}&body=${body}`;

      // Non-blocking toast to inform the user
      try { window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Email client opened', type: 'info', ttl: 3000 } })); } catch (e) {}

      setSubmitStatus('success');

      // Reset form after short delay
      setTimeout(() => {
        setName('');
        setEmail('');
        setBorderFeedback('');
        setIntervalTimerSettings('');
        setSuggestion('');
        setTimeout(onClose, 1500);
      }, 2000);

    } catch (error) {
      logger.error('Error submitting feedback:', error);
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.8)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '20px 16px',
        overflowY: 'auto'
      }}
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-modal-title"
        className="feedback-modal-content"
        style={{
          background: theme.card,
          borderRadius: theme.borderRadius,
          padding: 15,
          maxWidth: 600,
          width: '100%',
          maxHeight: 'clamp(500px, 85vh, 92vh)',
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'hidden',
          marginBottom: '20px'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              background: `${theme.accent}20`,
              padding: 10,
              borderRadius: theme.borderRadius,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Lightbulb size={24} color={theme.accent} aria-hidden="true" />
            </div>
            <h2 id="feedback-modal-title" style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Share Your Ideas</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            style={{
              background: 'transparent',
              border: 'none',
              color: getTextOpacity(theme, 0.6),
              cursor: 'pointer',
              padding: 8,
              borderRadius: theme.borderRadius,
              display: 'flex',
              alignItems: 'center',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}
            onMouseLeave={(e) => e.target.style.background = 'transparent'}
          >
            <X size={24} aria-hidden="true" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          {/* Scrollable content area */}
          <div style={{ flex: 1, overflowY: 'auto', paddingRight: 4, marginBottom: 12 }}>
          {/* About Section */}
          <div style={{
            background: 'rgba(255,255,255,0.05)',
            borderRadius: theme.borderRadius,
            padding: 15,
            marginBottom: 20,
            border: `1px solid ${theme.accent}20`
          }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: 18, fontWeight: 600, color: theme.accent }}>
              About
            </h3>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: getTextOpacity(theme, 0.8) }}>
              This app is a social timer tool designed to help you stay focused and accountable for any timed activity, from workouts to work sessions.
              With Pomodoro timers, interval training, collaborative focus rooms, and achievement tracking,
              we're building tools that help you stay motivated and productive.
            </p>
            <p style={{ margin: '12px 0 0 0', fontSize: 14, lineHeight: 1.6, color: getTextOpacity(theme, 0.8) }}>
              We're constantly improving based on your feedback. Share your ideas, report bugs,
              or suggest new features below!
            </p>
          </div>
          {/* Name (Optional) */}
          <div style={{ marginBottom: 20 }}>
            <label htmlFor="feedback-name" style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 8, color: getTextOpacity(theme, 0.9) }}>
              Your Name (Optional)
            </label>
            <input
              id="feedback-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Doe"
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.05)',
                border: `2px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: 14,
                color: theme.text,
                fontSize: 15,
                outline: 'none',
                transition: 'all 0.2s',
                boxSizing: 'border-box'
              }}
              onFocus={(e) => e.target.style.borderColor = theme.accent}
              onBlur={(e) => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
            />
          </div>

          {/* Email (Optional) */}
          <div style={{ marginBottom: 20 }}>
            <label htmlFor="feedback-email" style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 8, color: getTextOpacity(theme, 0.9) }}>
              Your Email (Optional - for follow-up)
            </label>
            <input
              id="feedback-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="john@example.com"
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.05)',
                border: `2px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: 14,
                color: theme.text,
                fontSize: 15,
                outline: 'none',
                transition: 'all 0.2s',
                boxSizing: 'border-box'
              }}
              onFocus={(e) => e.target.style.borderColor = theme.accent}
              onBlur={(e) => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
            />
          </div>

          {/* Border Feedback */}
          <div style={{ marginBottom: 20 }}>
            <label htmlFor="feedback-border" style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 8, color: getTextOpacity(theme, 0.9) }}>
              Border Feedback (Optional)
            </label>
            <input
              id="feedback-border"
              type="text"
              value={borderFeedback}
              onChange={(e) => setBorderFeedback(e.target.value)}
              placeholder="Suggestions for border styling, colors, etc."
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.05)',
                border: `2px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: 14,
                color: theme.text,
                fontSize: 15,
                outline: 'none',
                transition: 'all 0.2s',
                boxSizing: 'border-box'
              }}
              onFocus={(e) => e.target.style.borderColor = theme.accent}
              onBlur={(e) => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
            />
          </div>

          {/* Interval Timer Settings */}
          <div style={{ marginBottom: 20 }}>
            <label htmlFor="feedback-interval" style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 8, color: getTextOpacity(theme, 0.9) }}>
              Interval Timer Settings (Optional)
            </label>
            <input
              id="feedback-interval"
              type="text"
              value={intervalTimerSettings}
              onChange={(e) => setIntervalTimerSettings(e.target.value)}
              placeholder="Suggestions for interval timer features, UI, etc."
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.05)',
                border: `2px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: 14,
                color: theme.text,
                fontSize: 15,
                outline: 'none',
                transition: 'all 0.2s',
                boxSizing: 'border-box'
              }}
              onFocus={(e) => e.target.style.borderColor = theme.accent}
              onBlur={(e) => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
            />
          </div>

          {/* Suggestion */}
          <div style={{ marginBottom: 24 }}>
            <label htmlFor="feedback-suggestion" style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 8, color: getTextOpacity(theme, 0.9) }}>
              Your Suggestion or Feedback *
            </label>
            <textarea
              id="feedback-suggestion"
              aria-describedby="feedback-suggestion-hint"
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              placeholder="I think it would be great if..."
              required
              rows={6}
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.05)',
                border: `2px solid ${suggestion ? theme.accent : 'rgba(255,255,255,0.1)'}`,
                borderRadius: theme.borderRadius,
                padding: 14,
                color: theme.text,
                fontSize: 15,
                outline: 'none',
                transition: 'all 0.2s',
                boxSizing: 'border-box',
                resize: 'vertical',
                fontFamily: 'inherit'
              }}
            />
            <div id="feedback-suggestion-hint" style={{ fontSize: 12, color: getTextOpacity(theme, 0.5), marginTop: 6 }}>
              Share your ideas, report bugs, or suggest improvements
            </div>
          </div>
          </div>

          {/* Status Messages and Submit Button - Sticky at bottom */}
          <div style={{
            paddingTop: 16,
            paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
            background: theme.card,
            borderTop: '1px solid rgba(255,255,255,0.1)'
          }}>
          {/* Status Messages */}
          {submitStatus === 'success' && (
            <div role="status" style={{
              background: `${theme.accent}20`,
              border: `2px solid ${theme.accent}`,
              borderRadius: theme.borderRadius,
              padding: 16,
              marginBottom: 20,
              textAlign: 'center',
              color: theme.accent,
              fontSize: 14,
              fontWeight: 600
            }}>
              ✓ Thank you! Your email client should open now. Send the email to complete your submission.
            </div>
          )}

          {submitStatus === 'error' && (
            <div role="alert" style={{
              background: 'rgba(255,0,0,0.1)',
              border: '2px solid rgba(255,0,0,0.5)',
              borderRadius: theme.borderRadius,
              padding: 16,
              marginBottom: 20,
              textAlign: 'center',
              color: 'rgba(255,100,100,1)',
              fontSize: 14,
              fontWeight: 600
            }}>
              ✗ Something went wrong. Please try again or email us directly at suggestion@support.local
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || !suggestion.trim()}
            style={{
              width: '100%',
              background: suggestion.trim() ? theme.accent : 'rgba(255,255,255,0.1)',
              border: suggestion.trim() ? 'none' : `1px solid ${getTextOpacity(theme, 0.2)}`,
              borderRadius: theme.borderRadius,
              padding: 16,
              color: suggestion.trim() ? getContrastColor(theme.accent) : theme.text,
              cursor: suggestion.trim() ? 'pointer' : 'not-allowed',
              fontSize: 16,
              fontWeight: 600,
              transition: 'all 0.2s',
              boxShadow: suggestion.trim() ? `0 4px 12px ${theme.accent}40` : 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: isSubmitting ? 0.6 : 1
            }}
            onMouseEnter={(e) => {
              if (suggestion.trim() && !isSubmitting) {
                e.target.style.transform = 'translateY(-2px)';
                e.target.style.boxShadow = `0 6px 16px ${theme.accent}60`;
              }
            }}
            onMouseLeave={(e) => {
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = suggestion.trim() ? `0 4px 12px ${theme.accent}40` : 'none';
            }}
          >
            <Send size={18} aria-hidden="true" />
            {isSubmitting ? 'Opening Email...' : 'Send Suggestion'}
          </button>

          <div style={{
            fontSize: 12,
            color: getTextOpacity(theme, 0.5),
            marginTop: 12,
            textAlign: 'center'
          }}>
            Your feedback will be sent to suggestion@support.local
          </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FeedbackModal;
