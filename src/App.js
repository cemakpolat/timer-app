import React, { useState, useEffect, Suspense, lazy } from 'react';
import { RotateCcw, Clock, Zap, ChevronRight, Users, ListChecks } from 'lucide-react';
import './styles/global.css';
import { ModalProvider } from './context/ModalContext';
import { ToastProvider } from './context/ToastContext';
import usePresence from './hooks/usePresence';
import useFocusRoom from './hooks/useFocusRoom';
import useRealtimeServiceReady from './hooks/useRealtimeServiceReady';
import CreateRoomModal from './components/FocusRooms/CreateRoomModal';
import FeedbackModal from './components/FeedbackModal';
import InfoModal from './components/InfoModal';
import WorldClocks from './components/WorldClocks';
import Header from './components/Header';
import LazyLoadingFallback from './components/LazyLoadingFallback';
import TimerPanel from './components/panels/TimerPanel';
import IntervalPanel from './components/panels/IntervalPanel';
import CompositePanel from './components/panels/CompositePanel';
import EditTimerModal from './components/EditTimerModal';
import { formatDate } from './utils/formatters';
import { AMBIENT_SOUNDS } from './utils/constants';
import WeatherEffect from './components/WeatherEffect';
import { getContrastColor, getTextOpacity, inputStyle } from './utils/colorContrast';
import { SCENES } from './features/timer/scenes';
import { formatTime } from './features/timer/formatTime';
import useTimerController from './features/timer/useTimerController';
import useTimerLibrary from './features/timer/useTimerLibrary';
import ActiveTimerCard from './features/timer/ActiveTimerCard';
import CelebrationOverlay from './features/timer/CelebrationOverlay';
import CreateSceneModal from './features/timer/CreateSceneModal';
import StopwatchPanel from './features/timer/StopwatchPanel';
import TimerLibrarySection from './features/timer/TimerLibrarySection';
import { DeleteTimerModal, ShareLinkModal } from './features/timer/TimerModals';
import useRoomsController from './features/rooms/useRoomsController';
import FocusRoomsSection from './features/rooms/FocusRoomsSection';
import RoomTemplateSelectorModal from './features/rooms/RoomTemplateSelectorModal';
import useMediaController from './features/media/useMediaController';
import useAppSettings from './features/settings/useAppSettings';
import useAppPersistence from './features/settings/useAppPersistence';
import useBreakReminderSettings from './features/settings/useBreakReminderSettings';
import clearAllCache from './features/settings/clearAllCache';
import ThemeEditorModal from './features/settings/ThemeEditorModal';
import ClearCacheModal from './features/settings/ClearCacheModal';
import DeleteThemeModal from './features/settings/DeleteThemeModal';
import WeatherCustomizationModal from './features/settings/WeatherCustomizationModal';
import BreakReminderBanner from './features/settings/BreakReminderBanner';
import useProgressTracking from './features/progress/useProgressTracking';
import AchievementPopup from './features/progress/AchievementPopup';
import TimeCapsuleNotification from './features/progress/TimeCapsuleNotification';

// Lazy-loaded components
const AchievementsPanel = lazy(() => import('./components/panels/AchievementsPanel'));
const RoutinesPanel = lazy(() => import('./components/panels/RoutinesPanel'));

// accentInputStyle removed (unused) to satisfy lint rules

export default function TimerApp() {
  // Track realtime service readiness and music footer visibility via shared hooks.
  const serviceReady = useRealtimeServiceReady();

  // Use real presence hook (only when service is ready)
  const { activeUsers: realActiveUsers } = usePresence({
    enableHeartbeat: serviceReady,
    heartbeatInterval: 60000
  });

  // Use focus room hook
  const focusRoom = useFocusRoom();
  const { currentRoom, startTimer: startRoomTimer } = focusRoom;

  const settings = useAppSettings();
  const {
    theme,
    setTheme,
    effectiveTheme,
    previewTheme,
    themeOpacity,
    alarmSoundType,
    alarmVolume,
    ambientSoundType,
    ambientVolume,
    getCustomMusicUrl,
    weatherEffect,
    weatherConfig,
    showWorldClocks,
  } = settings;

  // Navigation states - RESTRUCTURED: Focus Rooms is now primary
  const [activeMainTab, setActiveMainTab] = useState('rooms'); // rooms, timer, stats (elevated focus rooms to primary)
  const [activeFeatureTab, setActiveFeatureTab] = useState(null); // timer, interval, stopwatch, composite, achievements, scenes

  const persistence = useAppPersistence(settings);
  const {
    saved,
    setSaved,
    repeatEnabled,
    setRepeatEnabled,
    timerVisualization,
    cleanMode,
  } = persistence;

  const [showShareModal, setShowShareModal] = useState(false);
  const [shareLink, setShareLink] = useState('');

  const media = useMediaController({
    alarmSoundType,
    alarmVolume,
    ambientSoundType,
    ambientVolume,
    getCustomMusicUrl,
  });
  const {
    isMusicFooterVisible,
    musicLibrary,
    background,
    playAlarm,
    startAmbient,
    stopAmbient,
    ambientAudioRef,
    getSoundFile,
  } = media;
  const {
    videoLoopFade,
    setVideoLoopFade,
    videoAudioEnabled,
    setVideoAudioEnabled,
    currentBackgroundLayer,
    incomingBackgroundLayer,
    renderBackgroundLayer,
  } = background;
  const {
    addLocalMusicSource,
    addMusicSelection,
    addRemoteMusicSource,
    availableMusicAssets,
    deleteMusicSource,
    getMusicSelectionStatus,
    musicSelections,
    musicSourceStatuses,
    musicSources,
    refreshMusicLibrary,
    releaseMusicSelectionUrl,
    removeMusicSelection,
    reorderMusicSelection,
    resolveMusicSelectionUrl,
    supportsLocalFolders: supportsLocalMusicFolders,
  } = musicLibrary;

  const {
    selectedBackgroundId,
    setSelectedBackgroundId,
    getAllBackgroundImages,
    getBackgroundImageUrl,
    releaseBackgroundImageUrl,
    uploadBackgroundImage,
    deleteBackgroundImage,
    remoteBackgroundImageSources,
    remoteBackgroundImageSourceStatuses,
    addRemoteBackgroundImageSource,
    deleteRemoteBackgroundImageSource,
    refreshRemoteBackgroundImages,
  } = background.images;

  const {
    slideSets,
    activeSlideSetId,
    createSlideSet,
    deleteSlideSet,
    renameSlideSet,
    setSlideInterval,
    setSlideTransition,
    addImageToSet,
    addVideoToSet,
    removeImageFromSet,
    removeMediaItemFromSet,
    setActiveSlideSetId,
  } = background.slides;

  const {
    selectedVideoId,
    setSelectedVideoId,
    getAllBackgroundVideos,
    getBackgroundVideoUrl,
    releaseBackgroundVideoUrl,
    uploadBackgroundVideo,
    deleteBackgroundVideo,
    remoteBackgroundVideoSources,
    remoteBackgroundVideoSourceStatuses,
    addRemoteBackgroundVideoSource,
    deleteRemoteBackgroundVideoSource,
    refreshRemoteBackgroundVideos,
  } = background.videos;

  // Use real active users from presence hook
  const activeUsers = realActiveUsers;

  const progress = useProgressTracking(persistence);

  const timer = useTimerController({
    activeMainTab,
    setActiveMainTab,
    setActiveFeatureTab,
    currentRoom,
    startRoomTimer,
    ambientSoundType,
    getSoundFile,
    playAlarm,
    startAmbient,
    stopAmbient,
    addToHistory: progress.addToHistory,
    repeatEnabled,
    saved,
    theme,
    setTheme,
  });
  const {
    mode,
    setMode,
    isRunning,
    time,
    inputHours,
    setInputHours,
    inputMinutes,
    setInputMinutes,
    inputSeconds,
    setInputSeconds,
    initialTime,
    setInitialTime,
    work,
    setWork,
    rest,
    setRest,
    rounds,
    setRounds,
    sequence,
    setSequence,
    currentStep,
    showBuilder,
    setShowBuilder,
    seqName,
    setSeqName,
    isTransitioning,
    activeScene,
    setActiveScene,
    startTimer,
    startInterval,
    startSequence,
    pauseTimer,
    resetTimer,
    moveSequenceStep,
    applySharedTimer,
  } = timer;

  const breakReminders = useBreakReminderSettings(isRunning);

  const library = useTimerLibrary({ timer, saved, setSaved });
  const {
    editingTimer,
    showEditTimerModal,
    saveSequence,
    openEditTimer,
    closeEditTimer,
    saveEditedTimer,
    cloneTemplateForEditing,
    collapsedGroups,
    setCollapsedGroups,
    confirmDelete,
  } = library;

  const rooms = useRoomsController({
    focusRoom,
    mode,
    isRunning,
    sequence,
    currentStep,
    getSoundFile,
    startAmbient,
    stopAmbient,
  });
  const {
    handleJoinRoom,
    showCreateRoomModal,
    setShowCreateRoomModal,
    setPrefillTemplateId,
    showTemplateSelector,
  } = rooms;

  // Parse URL parameters for shared timers and rooms (run once)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedTimer = params.get('timer');
    const joinRoomParam = params.get('joinRoom');

    if (sharedTimer) {
      try {
        const decoded = JSON.parse(atob(sharedTimer));
        applySharedTimer(decoded);
        // Clean URL
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (error) {
        console.error('Failed to parse shared timer:', error);
      }
    }

    if (joinRoomParam) {
      try {
        // Switch to rooms tab
        setActiveMainTab('rooms');
        // Join the room
        handleJoinRoom(joinRoomParam);
        // Clean URL
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (error) {
        console.error('Failed to join room from URL:', error);
      }
    }
  }, [applySharedTimer, handleJoinRoom]);

  const clearCache = () => clearAllCache({
    settings,
    persistence,
    timer,
    library,
    navigation: { setActiveMainTab, setActiveFeatureTab },
  });

  const shareCurrentTimer = () => {
    let timerData = {};
    if (mode === 'timer' && (inputHours || inputMinutes || inputSeconds)) {
      timerData = {
        type: 'quick',
        h: parseInt(inputHours) || 0,
        m: parseInt(inputMinutes) || 0,
        s: parseInt(inputSeconds) || 0
      };
    } else if (mode === 'interval') {
      timerData = {
        type: 'interval',
        work: work,
        rest: rest,
        rounds: rounds
      };
    } else {
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Set up a timer first to share it!', type: 'info', ttl: 3000 } }));
      return;
    }

    const encoded = btoa(JSON.stringify(timerData));
    const url = `${window.location.origin}${window.location.pathname}?timer=${encoded}`;
    navigator.clipboard.writeText(url);
    setShareLink(url);
    setShowShareModal(true);
    window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Timer link copied to clipboard!', type: 'success', ttl: 3000 } }));
  };

  const shareTimerGroup = (groupName) => {
    const groupTimers = saved.filter(t => t.group === groupName && !t.isSequence);
    const encoded = btoa(JSON.stringify({ group: groupName, timers: groupTimers }));
    const url = `${window.location.origin}${window.location.pathname}?import=${encoded}`;
    setShareLink(url); setShowShareModal(true); navigator.clipboard.writeText(url);
    window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Share link copied to clipboard!', type: 'success', ttl: 3000 } }));
  };

  // Determine which background to use (scene takes priority when timer is running)
  // Determine if we should show a scene background
  const shouldShowScene = (isRunning || currentRoom?.timer) && activeScene !== 'none' && SCENES[activeScene]?.bg;
  
  const baseBackground = shouldShowScene ? SCENES[activeScene].bg : (previewTheme || theme).bg;
  const activeBackground = baseBackground;

  const normalizedThemeVisibility = Number.isFinite(Number(themeOpacity))
    ? Math.min(1, Math.max(0, Number(themeOpacity)))
    : 1;

  return (
    <div
      className="app-container"
      style={{
        minHeight: '100vh',
        background: baseBackground,
        color: (previewTheme || theme).text || 'white',
        padding: '20px',
        paddingBottom: isMusicFooterVisible ? '72px' : '20px',
        fontFamily: 'system-ui',
        transition: 'color 0.3s ease-in-out',
        position: 'relative',
        zIndex: 1,
      }}
    >
      {renderBackgroundLayer(currentBackgroundLayer, 'background-current')}
      {renderBackgroundLayer(incomingBackgroundLayer, 'background-incoming', true)}

      <ModalProvider theme={effectiveTheme}>
      <ToastProvider theme={effectiveTheme}>
      <style>{`
        @keyframes pulseTimer {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.1); }
        }
        @keyframes confetti {
          0% { transform: translateY(-100vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
        @keyframes slideDown {
          0% { transform: translateX(-50%) translateY(-20px); opacity: 0; }
          100% { transform: translateX(-50%) translateY(0); opacity: 1; }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.2); }
        }
        .app-container { padding: 20px; }
        @media (max-width: 600px) { .app-container { padding: 10px; } }
        
        .confetti {
          position: fixed;
          width: 10px;
          height: 10px;
          z-index: 9999;
          /* Use a dynamic animation duration via CSS variable */
          animation: confetti var(--confetti-animation-duration) ease-out forwards;
        }

        /* Basic responsive adjustments for inputs and buttons */
        @media (max-width: 480px) {
          input[type="number"], select, button {
            font-size: 14px !important;
            padding: 12px !important;
          }
          .flex-wrap-sm {
            flex-wrap: wrap;
          }
          .grid-col-sm-3-to-1 { /* For 3-column grids collapsing to 1 */
            grid-template-columns: 1fr !important;
            gap: 8px !important; /* Adjust gap for stacked elements */
          }
          .grid-col-sm-3-to-1 > div {
             grid-column: span 1 / span 1 !important;
             width: 100% !important;
             /* margin-bottom handled by gap */
          }
          /* Adjustments for the HH:MM:SS inputs, ensuring they stack but stay small */
          .hh-mm-ss-input-group > input {
            width: 70px !important; /* Slightly smaller for very small screens */
            padding: 10px 4px !important;
            font-size: 16px !important;
          }
           .hh-mm-ss-input-group {
             justify-content: space-between !important; /* Spread them out a bit */
             gap: 4px !important;
           }
        }
         /* Remove Arrows/Spinners from number input */
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type=number] {
          -moz-appearance: textfield;
        }
      `}</style>

      {/* Global toasts rendered by ToastProvider (forwarded from legacy calls) */}

      {/* Achievement Unlock Popup */}
      {progress.showAchievement && <AchievementPopup theme={theme} achievement={progress.showAchievement} />}

      {/* Time Capsule Notification */}
      {progress.showCapsuleNotification && <TimeCapsuleNotification theme={theme} capsule={progress.showCapsuleNotification} onClose={progress.dismissCapsuleNotification} />}

      {/* Smart Break Reminder Banner */}
      {breakReminders.pendingReminder && <BreakReminderBanner effectiveTheme={effectiveTheme} breakReminders={breakReminders} />}

      {/* Celebration Screen */}
      <CelebrationOverlay theme={theme} timer={timer} timerVisualization={timerVisualization} />

      {showShareModal && <ShareLinkModal theme={theme} shareLink={shareLink} onClose={() => setShowShareModal(false)} />}
      {library.showDeleteModal && <DeleteTimerModal theme={theme} timerName={library.timerToDelete?.name} onClose={() => library.setShowDeleteModal(false)} onConfirm={library.executeDelete} />}
      {showCreateRoomModal && <CreateRoomModal theme={theme} onClose={() => { setShowCreateRoomModal(false); setPrefillTemplateId(null); }} onCreateRoom={rooms.handleCreateRoom} savedTimers={saved} prefillTemplateId={rooms.prefillTemplateId} />}
      {settings.showFeedbackModal && <FeedbackModal theme={theme} onClose={() => settings.setShowFeedbackModal(false)} />}
      {settings.showInfoModal && <InfoModal theme={theme} onClose={() => settings.setShowInfoModal(false)} />}
      {showWorldClocks && <WorldClocks theme={theme} onClose={() => settings.setShowWorldClocks(false)} weatherEffect={weatherEffect} weatherConfig={weatherConfig} />}

      {/* Create Scene Modal */}
      <CreateSceneModal theme={theme} open={library.showCreateSceneModal} onClose={() => library.setShowCreateSceneModal(false)} />

      {/* Color Picker Modal */}
      {settings.showColorPicker && <ThemeEditorModal theme={theme} settings={settings} />}

      {/* Clear Cache Confirmation Modal */}
      {settings.showClearCacheModal && <ClearCacheModal theme={theme} onClose={() => settings.setShowClearCacheModal(false)} onConfirm={clearCache} />}

      {/* Delete Theme Confirmation Modal */}
      {settings.showDeleteThemeModal && <DeleteThemeModal theme={theme} settings={settings} />}

      {/* Main Container with Header and Content */}
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '0 12px', position: 'relative', zIndex: 2, opacity: normalizedThemeVisibility, transition: 'opacity 0.3s ease-in-out' }}>
        
        <Header
          theme={effectiveTheme}
          themeOpacity={themeOpacity}
          setThemeOpacity={settings.setThemeOpacity}
          onShowInfo={() => settings.setShowInfoModal(true)}
          onShowAchievements={() => {
            setActiveMainTab('rooms');
            setActiveFeatureTab('achievements');
          }}
          onShowFeedback={() => settings.setShowFeedbackModal(true)}
          onShowWorldClocks={() => settings.setShowWorldClocks(true)}
          onShowSettings={() => settings.setShowSettings(!settings.showSettings)}
          showSettings={settings.showSettings}
          setShowSettings={settings.setShowSettings}
          settingsView={settings.settingsView}
          setSettingsView={settings.setSettingsView}
          cleanMode={cleanMode}
          toggleCleanMode={persistence.toggleCleanMode}
          themes={settings.themes}
          setTheme={setTheme}
          setEditingTheme={settings.setEditingTheme}
          setShowColorPicker={settings.setShowColorPicker}
          alarmVolume={alarmVolume}
          setAlarmVolume={settings.setAlarmVolume}
          ambientVolume={ambientVolume}
          setAmbientVolume={settings.setAmbientVolume}
          getTextOpacity={getTextOpacity}
          weatherEffect={weatherEffect}
          setWeatherEffect={settings.setWeatherEffect}
          weatherEffectFavorites={settings.weatherEffectFavorites}
          setWeatherEffectFavorites={settings.setWeatherEffectFavorites}
          SCENES={SCENES}
          AMBIENT_SOUNDS={AMBIENT_SOUNDS}
          ambientSound={ambientSoundType}
          setAmbientSound={settings.setAmbientSoundType}
          setEditingWeather={settings.setEditingWeather}
          customMusicFiles={settings.customMusicFiles}
          musicSelections={musicSelections}
          musicSources={musicSources}
          musicSourceStatuses={musicSourceStatuses}
          availableMusicAssets={availableMusicAssets}
          addRemoteMusicSource={addRemoteMusicSource}
          addLocalMusicSource={addLocalMusicSource}
          deleteMusicSource={deleteMusicSource}
          refreshMusicLibrary={refreshMusicLibrary}
          addMusicSelection={addMusicSelection}
          removeMusicSelection={removeMusicSelection}
          reorderMusicSelection={reorderMusicSelection}
          resolveMusicSelectionUrl={resolveMusicSelectionUrl}
          releaseMusicSelectionUrl={releaseMusicSelectionUrl}
          getMusicSelectionStatus={getMusicSelectionStatus}
          supportsLocalMusicFolders={supportsLocalMusicFolders}
          uploadCustomMusic={settings.uploadCustomMusic}
          deleteCustomMusic={settings.deleteCustomMusic}
          getCustomMusicUrl={getCustomMusicUrl}
          ensureCustomMusicUrl={settings.ensureCustomMusicUrl}
          getSoundFile={getSoundFile}
          renameCustomMusic={settings.renameCustomMusic}
          startAmbient={startAmbient}
          stopAmbient={stopAmbient}
          ambientAudioRef={ambientAudioRef}
          // Background images props
          selectedBackgroundId={selectedBackgroundId}
          setSelectedBackgroundId={setSelectedBackgroundId}
          getAllBackgroundImages={getAllBackgroundImages}
          getBackgroundImageUrl={getBackgroundImageUrl}
          releaseBackgroundImageUrl={releaseBackgroundImageUrl}
          uploadBackgroundImage={uploadBackgroundImage}
          deleteBackgroundImage={deleteBackgroundImage}
          remoteBackgroundImageSources={remoteBackgroundImageSources}
          remoteBackgroundImageSourceStatuses={remoteBackgroundImageSourceStatuses}
          addRemoteBackgroundImageSource={addRemoteBackgroundImageSource}
          deleteRemoteBackgroundImageSource={deleteRemoteBackgroundImageSource}
          refreshRemoteBackgroundImages={refreshRemoteBackgroundImages}
          // Slide set props
          slideSets={slideSets}
          activeSlideSetId={activeSlideSetId}
          createSlideSet={createSlideSet}
          deleteSlideSet={deleteSlideSet}
          renameSlideSet={renameSlideSet}
          setSlideInterval={setSlideInterval}
          setSlideTransition={setSlideTransition}
          addImageToSet={addImageToSet}
          addVideoToSet={addVideoToSet}
          removeImageFromSet={removeImageFromSet}
          removeMediaItemFromSet={removeMediaItemFromSet}
          setActiveSlideSetId={setActiveSlideSetId}
          // Video background props
          selectedVideoId={selectedVideoId}
          setSelectedVideoId={setSelectedVideoId}
          getAllBackgroundVideos={getAllBackgroundVideos}
          getBackgroundVideoUrl={getBackgroundVideoUrl}
          releaseBackgroundVideoUrl={releaseBackgroundVideoUrl}
          uploadBackgroundVideo={uploadBackgroundVideo}
          deleteBackgroundVideo={deleteBackgroundVideo}
          remoteBackgroundVideoSources={remoteBackgroundVideoSources}
          remoteBackgroundVideoSourceStatuses={remoteBackgroundVideoSourceStatuses}
          addRemoteBackgroundVideoSource={addRemoteBackgroundVideoSource}
          deleteRemoteBackgroundVideoSource={deleteRemoteBackgroundVideoSource}
          videoLoopFade={videoLoopFade}
          setVideoLoopFade={setVideoLoopFade}
          videoAudioEnabled={videoAudioEnabled}
          setVideoAudioEnabled={setVideoAudioEnabled}
          refreshRemoteBackgroundVideos={refreshRemoteBackgroundVideos}
          breakReminderSettings={breakReminders.breakReminderSettings}
          updateBreakReminderSettings={breakReminders.updateBreakReminderSettings}
          toggleBreakReminders={breakReminders.toggleBreakReminders}
          toggleBreakReminder={breakReminders.toggleBreakReminder}
          setBreakReminderInterval={breakReminders.setBreakReminderInterval}
          notificationsGranted={breakReminders.notificationsGranted}
          requestNotificationPermission={breakReminders.requestNotificationPermission}
          BREAK_REMINDERS={breakReminders.BREAK_REMINDERS}
          // Timer visualization props
          timerVisualization={timerVisualization}
          setTimerVisualization={persistence.setTimerVisualization}
          // Border radius props
          customBorderRadius={settings.customBorderRadius}
          setCustomBorderRadius={settings.setCustomBorderRadius}
        />

        {/* Primary Navigation Tabs - RESTRUCTURED */}
        {/* Hide navigation in Clean Mode when not running */}
        {!(theme.isCleanMode || cleanMode) && !isRunning && time === 0 && !isTransitioning && (
          <div style={{ display: 'flex', gap: 6, marginBottom: 16, background: theme.card, borderRadius: theme.borderRadius, padding: 6 }}>
            {[
              { label: 'Focus Rooms', value: 'rooms', icon: Users },
              { label: 'Timer', value: 'timer', icon: Clock },
              { label: 'Routines', value: 'routines', icon: ListChecks }
            ].map(tab => (
              <button
                key={tab.value}
                onClick={() => {
                  setActiveMainTab(tab.value);
                  setActiveFeatureTab(null); // Clear feature tab when switching main tabs
                }}
                style={{
                  flex: 1,
                  background: activeMainTab === tab.value ? theme.accent : 'transparent',
                  border: 'none',
                  borderRadius: theme.borderRadius,
                  padding: '8px 6px',
                  color: activeMainTab === tab.value ? getContrastColor(theme.accent) : theme.text,
                  cursor: 'pointer',
                  fontSize: 11,
                  fontWeight: 600,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  transition: 'all 0.2s'
                }}
              >
                <tab.icon className="tab-icon" size={16} />
                <span className="tab-label" style={{ marginTop: 4, fontSize: 11 }}>{tab.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Secondary Navigation Tabs - Timer Sub-tabs */}
        {/* Hide in Clean Mode when not running */}
        {!(theme.isCleanMode || cleanMode) && !isRunning && time === 0 && !isTransitioning && activeMainTab === 'timer' && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, justifyContent: 'center' }}>
            {[
              { label: 'Interval', value: 'interval', icon: Zap },
              { label: 'TimerBlocks', value: 'timerblocks', icon: Clock },
              { label: 'Stopwatch', value: 'stopwatch', icon: RotateCcw },
              { label: 'Composite', value: 'composite', icon: ChevronRight }
            ].map(tab => (
              <button
                key={tab.value}
                onClick={() => {
                  setActiveFeatureTab(tab.value);
                  if (tab.value === 'composite') {
                    setMode('sequence');
                    setShowBuilder(true);
                  } else {
                    setMode(tab.value);
                  }
                }}
                title={tab.label}
                style={{
                  background: activeFeatureTab === tab.value ? theme.accent : 'rgba(255,255,255,0.05)',
                  border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                  borderRadius: theme.borderRadius,
                  padding: 10,
                  color: activeFeatureTab === tab.value ? getContrastColor(theme.accent) : getTextOpacity(theme, 0.6),
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s'
                }}
              >
                <tab.icon className="tab-icon" size={18} />
                <span className="tab-label" style={{ marginLeft: 8, fontSize: 13 }}>{tab.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Secondary Navigation Tabs - Other Features */}
        {/* Hide in Clean Mode when not running */}
        {!(theme.isCleanMode || cleanMode) && !isRunning && time === 0 && !isTransitioning && activeMainTab !== 'timer' && (
          <div style={{ display: 'flex', gap: 6, marginBottom: 16, overflowX: 'auto' }}>
            {activeMainTab === 'rooms' && [].map(tab => (
              <button
                key={tab.value}
                onClick={() => setActiveFeatureTab(activeFeatureTab === tab.value ? null : tab.value)}
                style={{
                  flex: 1,
                  background: activeFeatureTab === tab.value ? 'rgba(255,255,255,0.1)' : 'transparent',
                  border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                  borderRadius: theme.borderRadius,
                  padding: '8px 10px',
                  color: activeFeatureTab === tab.value ? getContrastColor(theme.accent) : getTextOpacity(theme, 0.6),
                  cursor: 'pointer',
                  fontSize: 11,
                  fontWeight: 500,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  whiteSpace: 'nowrap',
                  transition: 'all 0.2s'
                }}
              >
                <tab.icon className="tab-icon" size={14} />
                <span className="tab-label" style={{ marginLeft: 8, fontSize: 11 }}>{tab.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Active Now Indicator - Only show in Focus Rooms tab and not in Clean Mode */}
        {activeMainTab === 'rooms' && !(theme.isCleanMode || cleanMode) && (
          <div style={{ textAlign: 'center', marginBottom: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', animation: 'pulse 2s ease-in-out infinite' }} />
            <div style={{ fontSize: 14, color: getTextOpacity(theme, 0.7) }}>
              <span style={{ fontWeight: 600, color: theme.accent }}>{activeUsers}</span> people getting focused right now
            </div>
          </div>
        )}

        <ActiveTimerCard theme={theme} timer={timer} timerVisualization={timerVisualization} repeatEnabled={repeatEnabled} setRepeatEnabled={setRepeatEnabled} />

        {!isRunning && time === 0 && !isTransitioning && (
          <>
            {/* Interval Tab Content */}
            {activeMainTab === 'interval' && !activeFeatureTab && (
              <IntervalPanel
                theme={theme}
                work={work}
                               rest={rest}
                rounds={rounds}
                setWork={setWork}
                setRest={setRest}
                setRounds={setRounds}
                startInterval={startInterval}
                shareCurrentTimer={shareCurrentTimer}
              />
            )}

            {/* Composite Tab Content */}
            {activeMainTab === 'composite' && !activeFeatureTab && (
              <CompositePanel
                theme={theme}
                showBuilder={showBuilder}
                setShowBuilder={setShowBuilder}
                seqName={seqName}
                setSeqName={setSeqName}
                sequence={sequence}
                setSequence={setSequence}
                moveSequenceStep={moveSequenceStep}
                startSequence={startSequence}
                saveSequence={saveSequence}
                inputStyle={inputStyle}
              />
            )}

            {/* Composite Panel for Composite tab - moved upwards */}
            {activeMainTab === 'timer' && activeFeatureTab === 'composite' && !(isRunning || time > 0 || isTransitioning) && (
              <CompositePanel
                theme={theme}
                showBuilder={showBuilder}
                setShowBuilder={setShowBuilder}
                seqName={seqName}
                setSeqName={setSeqName}
                sequence={sequence}
                setSequence={setSequence}
                moveSequenceStep={moveSequenceStep}
                startSequence={startSequence}
                saveSequence={saveSequence}
                inputStyle={inputStyle}
              />
            )}

            {/* Your Timers Section - Shows only on TimerBlocks and Composite tabs */}
            {activeMainTab === 'timer' && (activeFeatureTab === 'timerblocks' || activeFeatureTab === 'composite') && !(isRunning || time > 0 || isTransitioning) && (
              <TimerLibrarySection theme={theme} activeMainTab={activeMainTab} activeFeatureTab={activeFeatureTab} timer={timer} library={library} saved={saved} shareTimerGroup={shareTimerGroup} />
            )}
          </>
        )}

            {/* Main Content - Suspense Boundary for Lazy-Loaded Components */}
            {/* Hide all main content in Clean Mode when not running */}
            {!(theme.isCleanMode || cleanMode) && (
            <Suspense fallback={<LazyLoadingFallback theme={theme} />}>
              {/* Focus Rooms Main Tab */}
              {activeMainTab === 'rooms' && !activeFeatureTab && !(isRunning || time > 0 || isTransitioning) && (
                <FocusRoomsSection
                  theme={theme}
                  rooms={rooms}
                  timer={timer}
                  activeBackground={activeBackground}
                  timerVisualization={timerVisualization}
                  customMusicFiles={settings.customMusicFiles}
                />
              )}

              {/* Timer Main Tab - Show selected timer type */}
              {activeMainTab === 'timer' && !activeFeatureTab && !(isRunning || time > 0 || isTransitioning) && (
                <TimerPanel
                  theme={theme}
                  time={time}
                  initialTime={initialTime}
                  isRunning={isRunning}
                  mode={mode}
                  work={work}
                  rest={rest}
                  rounds={rounds}
                  inputHours={inputHours}
                  inputMinutes={inputMinutes}
                  inputSeconds={inputSeconds}
                  setInputHours={setInputHours}
                  setInputMinutes={setInputMinutes}
                  setInputSeconds={setInputSeconds}
                  setInitialTime={setInitialTime}
                  setWork={setWork}
                  setRest={setRest}
                  setRounds={setRounds}
                  startTimer={startTimer}
                  pauseTimer={pauseTimer}
                  resetTimer={resetTimer}
                  formatTime={formatTime}
                  savedTimers={saved}
                  setSavedTimers={setSaved}
                  collapsedGroups={collapsedGroups}
                  setCollapsedGroups={setCollapsedGroups}
                  confirmDelete={confirmDelete}
                  activeScene={activeScene}
                  setActiveScene={setActiveScene}
                  SCENES={SCENES}
                  showBuilder={showBuilder}
                  setShowBuilder={setShowBuilder}
                  sequence={sequence}
                  setSequence={setSequence}
                  startSequence={startSequence}
                  activeMainTab={activeMainTab}
                />
              )}

              {/* Timer Feature Tabs */}
              {activeMainTab === 'timer' && activeFeatureTab === 'interval' && !(isRunning || time > 0 || isTransitioning) && (
                <IntervalPanel
                  theme={theme}
                  time={time}
                  isRunning={isRunning}
                  work={work}
                  rest={rest}
                  rounds={rounds}
                  setWork={setWork}
                  setRest={setRest}
                  setRounds={setRounds}
                  startInterval={startInterval}
                  pauseTimer={pauseTimer}
                  resetTimer={resetTimer}
                  formatTime={formatTime}
                  activeScene={activeScene}
                  setActiveScene={setActiveScene}
                  SCENES={SCENES}
                />
              )}

              {/* Routines Main Tab */}
              {activeMainTab === 'routines' && !activeFeatureTab && !(isRunning || time > 0 || isTransitioning) && (
                <Suspense fallback={<LazyLoadingFallback theme={theme} />}>
                      <RoutinesPanel
                        theme={theme}
                    savedSequences={saved.filter(t => t.isSequence)}
                    savedTimers={saved.filter(t => !t.isSequence)}
                    onStartRoutine={timer.startRoutine}
                    onCreateRoutineRoom={rooms.openRoutineRoomTemplateSelector}
                    onCreateRoomWithTemplate={rooms.openCreateRoomWithTemplate}
                    onCloneTemplate={async (cloneData) => {
                      return cloneTemplateForEditing(cloneData);
                    }}
                    onDeleteRoutine={(id) => {
                      setSaved(prev => prev.filter(t => t.name.toLowerCase().trim() !== id.toLowerCase().trim()));
                      window.dispatchEvent(new CustomEvent('app-toast', {
                        detail: {
                          message: 'Routine deleted',
                          type: 'success',
                          ttl: 2000
                        }
                      }));
                    }}
                    onEditRoutine={(routine) => {
                      openEditTimer(routine);
                    }}
                    onCreateNewRoutine={() => {
                      setActiveMainTab('timer');
                      setActiveFeatureTab('composite');
                      setShowBuilder(true);
                    }}
                  />
                </Suspense>
              )}

              {/* Feature Tabs for Rooms */}
              {activeMainTab === 'rooms' && activeFeatureTab === 'achievements' && !(isRunning || time > 0 || isTransitioning) && (
                <AchievementsPanel
                  theme={theme}
                  ACHIEVEMENTS={progress.achievementDefinitions}
                  achievements={persistence.achievements}
                  getSmartSuggestions={progress.getSmartSuggestions}
                  dailyChallenge={persistence.dailyChallenge}
                  timeCapsules={persistence.timeCapsules}
                  showCapsuleInput={progress.showCapsuleInput}
                  capsuleMessage={progress.capsuleMessage}
                  history={persistence.history}
                  setShowCapsuleInput={progress.setShowCapsuleInput}
                  setCapsuleMessage={progress.setCapsuleMessage}
                  createTimeCapsule={progress.createTimeCapsule}
                  exportData={persistence.exportData}
                  importData={persistence.importData}
                  formatDate={formatDate}
                />
              )}

              {activeMainTab === 'timer' && activeFeatureTab === 'stopwatch' && !(isRunning || time > 0 || isTransitioning) && (
                <StopwatchPanel theme={theme} timer={timer} />
              )}

              {activeMainTab === 'timer' && activeFeatureTab === 'achievements' && !(isRunning || time > 0 || isTransitioning) && (
                <AchievementsPanel theme={theme} formatDate={formatDate} />
              )}
            </Suspense>
            )}

            {/* Timer Display - Always show in Clean Mode when running */}
      </div>

      {/* Weather Effect Canvas */}
      {weatherEffect !== 'none' && !showWorldClocks && (
        <WeatherEffect type={weatherEffect} config={weatherConfig[weatherEffect]} />
      )}

      {/* Edit cloned timer modal */}
      {showEditTimerModal && editingTimer && (
        <EditTimerModal
          theme={theme}
          timer={editingTimer}
          onClose={closeEditTimer}
          onSave={saveEditedTimer}
        />
      )}

{/* Room Template Selector Modal */}
        {showTemplateSelector && <RoomTemplateSelectorModal theme={theme} rooms={rooms} />}

      {/* Weather Customization Modal */}
      {settings.editingWeather && <WeatherCustomizationModal theme={theme} settings={settings} />}

      </ToastProvider>
      </ModalProvider>
    </div>
  );
}