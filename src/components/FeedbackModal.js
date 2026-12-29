import React, { useState } from 'react';
import { useModal } from '../context/ModalContext';
import { Send, MessageSquareHeart, Sparkles, CircleCheck, CircleAlert } from 'lucide-react';
import { Button, Modal } from './ui';
import { logger } from '../utils/logger';
import useDialogFocus from '../hooks/useDialogFocus';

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

  const fields = [
    { id: 'feedback-name', label: 'Your Name (Optional)', type: 'text', value: name, set: setName, placeholder: 'John Doe', autoComplete: 'name' },
    { id: 'feedback-email', label: 'Your Email (Optional - for follow-up)', type: 'email', value: email, set: setEmail, placeholder: 'john@example.com', autoComplete: 'email' },
    { id: 'feedback-border', label: 'Border Feedback (Optional)', type: 'text', value: borderFeedback, set: setBorderFeedback, placeholder: 'Suggestions for border styling, colors, etc.' },
    { id: 'feedback-interval', label: 'Interval Timer Settings (Optional)', type: 'text', value: intervalTimerSettings, set: setIntervalTimerSettings, placeholder: 'Suggestions for interval timer features, UI, etc.' },
  ];

  return (
    <Modal
      dialogRef={dialogRef}
      onClose={onClose}
      titleId="feedback-modal-title"
      title="Share Your Ideas"
      subtitle="Ideas, bugs, wishes: we read everything."
      icon={<MessageSquareHeart size={22} strokeWidth={1.75} />}
      size="md"
      footer={
        <>
          <span className="ff-hint" style={{ marginRight: 'auto', alignSelf: 'center' }}>Sent to suggestion@support.local</span>
          <Button type="submit" form="feedback-form" disabled={isSubmitting || !suggestion.trim()} icon={<Send size={17} aria-hidden="true" />}>
            {isSubmitting ? 'Opening Email...' : 'Send Suggestion'}
          </Button>
        </>
      }
    >
      <form id="feedback-form" onSubmit={handleSubmit} className="ff-form">
        <div className="ff-callout ff-callout--plain">
          <Sparkles size={18} aria-hidden="true" style={{ color: 'var(--ff-accent)' }} />
          <p style={{ margin: 0 }}>
            Focus &amp; Fit helps you stay focused and accountable, from workouts to deep work.
            We improve it based on your feedback, so tell us what would make it better.
          </p>
        </div>

        <div className="ff-field-grid ff-field-grid--2">
          {fields.map((f) => (
            <div key={f.id} className="ff-field">
              <label htmlFor={f.id} className="ff-field__label">{f.label}</label>
              <input
                id={f.id}
                type={f.type}
                className="ff-input"
                value={f.value}
                onChange={(e) => f.set(e.target.value)}
                placeholder={f.placeholder}
                autoComplete={f.autoComplete}
              />
            </div>
          ))}
        </div>

        <div className="ff-field">
          <label htmlFor="feedback-suggestion" className="ff-field__label">Your Suggestion or Feedback *</label>
          <textarea
            id="feedback-suggestion"
            aria-describedby="feedback-suggestion-hint"
            className="ff-input ff-textarea"
            value={suggestion}
            onChange={(e) => setSuggestion(e.target.value)}
            placeholder="I think it would be great if..."
            required
            rows={6}
          />
          <p id="feedback-suggestion-hint" className="ff-hint">Share your ideas, report bugs, or suggest improvements</p>
        </div>

        {submitStatus === 'success' && (
          <div role="status" className="ff-callout ff-callout--success">
            <CircleCheck size={18} aria-hidden="true" style={{ color: 'var(--ff-success)' }} />
            Thank you! Your email client should open now. Send the email to complete your submission.
          </div>
        )}
        {submitStatus === 'error' && (
          <div role="alert" className="ff-callout ff-callout--danger">
            <CircleAlert size={18} aria-hidden="true" style={{ color: 'var(--ff-danger)' }} />
            Something went wrong. Please try again or email us directly at suggestion@support.local
          </div>
        )}
      </form>
    </Modal>
  );
};

export default FeedbackModal;
