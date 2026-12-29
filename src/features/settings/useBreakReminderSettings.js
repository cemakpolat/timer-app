import useBreakReminders from '../../hooks/useBreakReminders';
import { useNotifications } from '../../hooks/useNotifications';

/**
 * Break reminders plus the browser notification permission they rely on.
 */
export default function useBreakReminderSettings(isRunning) {
  // Notifications (used by break reminders for browser notifications)
  const { isGranted: notificationsGranted, sendNotification, requestPermission: requestNotificationPermission } = useNotifications();

  const {
    settings: breakReminderSettings,
    updateSettings: updateBreakReminderSettings,
    toggleEnabled: toggleBreakReminders,
    toggleReminder: toggleBreakReminder,
    setReminderInterval: setBreakReminderInterval,
    pendingReminder,
    resetReminder,
    dismissReminder,
    BREAK_REMINDERS,
  } = useBreakReminders(isRunning, notificationsGranted ? sendNotification : null);

  return {
    notificationsGranted,
    requestNotificationPermission,
    breakReminderSettings,
    updateBreakReminderSettings,
    toggleBreakReminders,
    toggleBreakReminder,
    setBreakReminderInterval,
    pendingReminder,
    resetReminder,
    dismissReminder,
    BREAK_REMINDERS,
  };
}
