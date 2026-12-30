import React, { useState, useEffect } from 'react';
import { Hourglass, DoorOpen, TimerReset, LogOut, CircleAlert } from 'lucide-react';
import useDialogFocus from '../../hooks/useDialogFocus';
import { Button, Modal, Select } from '../ui';

/**
 * RoomExpirationModal
 * Shown when room timer expires. Owner can:
 * - Extend timer (max 30 min per extension)
 * - Close room immediately
 * - Do nothing (auto-closes after grace period)
 */
const RoomExpirationModal = ({ 
  isOpen, 
  roomId, 
  isOwner, 
  onExtend, 
  onClose, 
  gracePeriodSec = 120,
  maxExtensionMinutes = 30
}) => {
  const [secondsLeft, setSecondsLeft] = useState(gracePeriodSec);
  const [extensionMinutes, setExtensionMinutes] = useState(5);
  const [isExtending, setIsExtending] = useState(false);
  const [error, setError] = useState(null);
  // No Escape-to-close: closing here means closing/leaving the room, which must be an explicit choice
  const dialogRef = useDialogFocus({ isOpen, closeOnEscape: false });

  // Countdown timer
  useEffect(() => {
    if (!isOpen) return;

    const interval = setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          // Auto-close when time expires
          onClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen, onClose]);

  const handleExtend = async () => {
    if (!isOwner) return;
    
    setIsExtending(true);
    setError(null);

    try {
      const extensionMs = extensionMinutes * 60 * 1000;
      await onExtend(extensionMs);
      // Modal will close automatically when room updates
    } catch (err) {
      console.error('Failed to extend timer:', err);
      setError(err.message || 'Failed to extend timer');
    } finally {
      setIsExtending(false);
    }
  };

  if (!isOpen) return null;

  const minutesLeft = Math.floor(secondsLeft / 60);
  const secondsLeftInMin = secondsLeft % 60;

  return (
    <Modal
      dialogRef={dialogRef}
      titleId="room-expiration-title"
      title="Timer Expired"
      subtitle={`Room will auto-close in ${minutesLeft}:${secondsLeftInMin.toString().padStart(2, '0')}`}
      icon={<Hourglass size={22} strokeWidth={1.75} />}
      size="sm"
      describedBy="room-expiration-description"
      hideClose
      closeOnBackdrop={false}
      closeOnEscape={false}
      footer={isOwner ? (
        <>
          <Button
            variant="danger"
            onClick={onClose}
            disabled={isExtending}
            icon={<DoorOpen size={17} strokeWidth={1.75} aria-hidden="true" />}
          >
            Close Room Now
          </Button>
          <Button
            onClick={handleExtend}
            disabled={isExtending}
            icon={<TimerReset size={17} strokeWidth={1.75} aria-hidden="true" />}
          >
            {isExtending ? 'Extending...' : 'Extend Timer'}
          </Button>
        </>
      ) : (
        <Button variant="secondary" onClick={onClose} icon={<LogOut size={17} strokeWidth={1.75} aria-hidden="true" />}>
          Leave Room
        </Button>
      )}
    >
      {isOwner ? (
        <>
          <p id="room-expiration-description" className="ff-muted" style={{ margin: 0 }}>
            Your focus session has ended. What would you like to do?
          </p>

          <div className="ff-field">
            <label htmlFor="room-expiration-extend" className="ff-field__label">Extend timer by:</label>
            <Select
              id="room-expiration-extend"
              className="ff-input ff-select"
              value={extensionMinutes}
              onChange={(e) => setExtensionMinutes(Number(e.target.value))}
              disabled={isExtending}
            >
              {[5, 10, 15, 20, 25, 30].map(min => (
                <option key={min} value={min}>{min} min</option>
              ))}
            </Select>
            <p className="ff-hint">You can extend up to {maxExtensionMinutes} minutes at a time.</p>
          </div>

          {error && (
            <div role="alert" className="ff-callout ff-callout--danger">
              <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" style={{ color: 'var(--ff-danger)' }} />
              {error}
            </div>
          )}
        </>
      ) : (
        <p id="room-expiration-description" className="ff-muted" style={{ margin: 0 }}>
          The room owner will decide whether to close or extend. Please wait...
        </p>
      )}
    </Modal>
  );
};

export default RoomExpirationModal;
