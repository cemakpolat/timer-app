import React from 'react';
import { Check, Lightbulb } from 'lucide-react';
import { Button } from '../../components/ui';
import { ReminderIcon } from './reminderIcons';
import '../../styles/ff-settings.css';

export default function BreakReminderBanner({ breakReminders }) {
  const { pendingReminder, resetReminder, dismissReminder } = breakReminders;

  return (
    <div className="ff-reminder-banner ff-glass" role="status" aria-live="polite">
      <span className="ff-reminder-icon">
        <ReminderIcon id={pendingReminder.id} />
      </span>
      <div className="ff-reminder-banner__body">
        <p className="ff-reminder-banner__title">{pendingReminder.label}</p>
        <p className="ff-reminder-banner__desc">{pendingReminder.description}</p>
        {pendingReminder.tip && (
          <p className="ff-reminder-banner__tip">
            <Lightbulb size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{pendingReminder.tip}</span>
          </p>
        )}
      </div>
      <div className="ff-reminder-banner__actions">
        <Button
          variant="primary"
          size="sm"
          icon={<Check size={16} strokeWidth={1.75} aria-hidden="true" />}
          onClick={() => { resetReminder(pendingReminder.id); }}
        >
          Done
        </Button>
        <Button variant="ghost" size="sm" onClick={dismissReminder}>
          Later
        </Button>
      </div>
    </div>
  );
}
