import React from 'react';
import CreateRoomModal from '../FocusRooms/CreateRoomModal';
import FeedbackModal from '../FeedbackModal';
import InfoModal from '../InfoModal';
import WorldClocks from '../WorldClocks';
import AchievementPopup from '../../features/progress/AchievementPopup';
import TimeCapsuleNotification from '../../features/progress/TimeCapsuleNotification';
import BreakReminderBanner from '../../features/settings/BreakReminderBanner';
import ThemeEditorModal from '../../features/settings/ThemeEditorModal';
import ClearCacheModal from '../../features/settings/ClearCacheModal';
import DeleteThemeModal from '../../features/settings/DeleteThemeModal';
import CelebrationOverlay from '../../features/timer/CelebrationOverlay';
import CreateSceneModal from '../../features/timer/CreateSceneModal';
import { DeleteTimerModal, ShareLinkModal } from '../../features/timer/TimerModals';

// Popups, banners and modals rendered above the main content.
export default function AppOverlays({ theme, settings, persistence, progress, breakReminders, timer, library, rooms, sharing, onClearCache }) {
  const { effectiveTheme } = settings;
  const { saved, timerVisualization } = persistence;

  return (
    <>
      {/* Global toasts rendered by ToastProvider (forwarded from legacy calls) */}

      {/* Achievement Unlock Popup */}
      {progress.showAchievement && <AchievementPopup theme={theme} achievement={progress.showAchievement} />}

      {/* Time Capsule Notification */}
      {progress.showCapsuleNotification && <TimeCapsuleNotification theme={theme} capsule={progress.showCapsuleNotification} onClose={progress.dismissCapsuleNotification} />}

      {/* Smart Break Reminder Banner */}
      {breakReminders.pendingReminder && <BreakReminderBanner effectiveTheme={effectiveTheme} breakReminders={breakReminders} />}

      {/* Celebration Screen */}
      <CelebrationOverlay theme={theme} timer={timer} timerVisualization={timerVisualization} />

      {sharing.showShareModal && <ShareLinkModal theme={theme} shareLink={sharing.shareLink} onClose={() => sharing.setShowShareModal(false)} />}
      {library.showDeleteModal && <DeleteTimerModal theme={theme} timerName={library.timerToDelete?.name} onClose={() => library.setShowDeleteModal(false)} onConfirm={library.executeDelete} />}
      {rooms.showCreateRoomModal && <CreateRoomModal theme={theme} onClose={() => { rooms.setShowCreateRoomModal(false); rooms.setPrefillTemplateId(null); }} onCreateRoom={rooms.handleCreateRoom} savedTimers={saved} prefillTemplateId={rooms.prefillTemplateId} />}
      {settings.showFeedbackModal && <FeedbackModal theme={theme} onClose={() => settings.setShowFeedbackModal(false)} />}
      {settings.showInfoModal && <InfoModal theme={theme} onClose={() => settings.setShowInfoModal(false)} />}
      {settings.showWorldClocks && <WorldClocks theme={theme} onClose={() => settings.setShowWorldClocks(false)} weatherEffect={settings.weatherEffect} weatherConfig={settings.weatherConfig} />}

      {/* Create Scene Modal */}
      <CreateSceneModal theme={theme} open={library.showCreateSceneModal} onClose={() => library.setShowCreateSceneModal(false)} />

      {/* Color Picker Modal */}
      {settings.showColorPicker && <ThemeEditorModal theme={theme} settings={settings} />}

      {/* Clear Cache Confirmation Modal */}
      {settings.showClearCacheModal && <ClearCacheModal theme={theme} onClose={() => settings.setShowClearCacheModal(false)} onConfirm={onClearCache} />}

      {/* Delete Theme Confirmation Modal */}
      {settings.showDeleteThemeModal && <DeleteThemeModal theme={theme} settings={settings} />}
    </>
  );
}
