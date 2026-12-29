import React, { useState } from 'react';
import './styles/global.css';
import usePresence from './hooks/usePresence';
import useFocusRoom from './hooks/useFocusRoom';
import useRealtimeServiceReady from './hooks/useRealtimeServiceReady';
import useLaunchParams from './hooks/useLaunchParams';
import { SCENES } from './features/timer/scenes';
import useTimerController from './features/timer/useTimerController';
import useTimerLibrary from './features/timer/useTimerLibrary';
import useTimerSharing from './features/timer/useTimerSharing';
import ActiveTimerCard from './features/timer/ActiveTimerCard';
import useRoomsController from './features/rooms/useRoomsController';
import useMediaController from './features/media/useMediaController';
import useAppSettings from './features/settings/useAppSettings';
import useAppPersistence from './features/settings/useAppPersistence';
import useBreakReminderSettings from './features/settings/useBreakReminderSettings';
import clearAllCache from './features/settings/clearAllCache';
import useProgressTracking from './features/progress/useProgressTracking';
import AppShell from './components/layout/AppShell';
import AppOverlays from './components/layout/AppOverlays';
import AppBottomLayers from './components/layout/AppBottomLayers';
import AppHeader from './components/layout/AppHeader';
import NavigationTabs from './components/layout/NavigationTabs';
import ActiveUsersIndicator from './components/layout/ActiveUsersIndicator';
import IdlePanels from './components/layout/IdlePanels';
import MainPanel from './components/layout/MainPanel';

export default function TimerApp() {
  // Track realtime service readiness via shared hook.
  const serviceReady = useRealtimeServiceReady();

  // Use real presence hook (only when service is ready)
  const { activeUsers } = usePresence({
    enableHeartbeat: serviceReady,
    heartbeatInterval: 60000
  });

  const focusRoom = useFocusRoom();

  const settings = useAppSettings();
  const { theme, setTheme, effectiveTheme, previewTheme, themeOpacity } = settings;

  // Navigation states - Focus Rooms is the primary tab
  const [activeMainTab, setActiveMainTab] = useState('rooms'); // rooms, timer, routines
  const [activeFeatureTab, setActiveFeatureTab] = useState(null); // interval, timerblocks, stopwatch, composite, achievements
  const navigation = { activeMainTab, setActiveMainTab, activeFeatureTab, setActiveFeatureTab };

  const persistence = useAppPersistence(settings);
  const { saved, setSaved, repeatEnabled, setRepeatEnabled, timerVisualization, cleanMode } = persistence;

  const media = useMediaController({
    alarmSoundType: settings.alarmSoundType,
    alarmVolume: settings.alarmVolume,
    ambientSoundType: settings.ambientSoundType,
    ambientVolume: settings.ambientVolume,
    getCustomMusicUrl: settings.getCustomMusicUrl,
  });
  const { getSoundFile, playAlarm, startAmbient, stopAmbient } = media;

  const progress = useProgressTracking(persistence);

  const timer = useTimerController({
    activeMainTab,
    setActiveMainTab,
    setActiveFeatureTab,
    currentRoom: focusRoom.currentRoom,
    startRoomTimer: focusRoom.startTimer,
    ambientSoundType: settings.ambientSoundType,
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
  const { isRunning, time, isTransitioning, activeScene } = timer;

  const breakReminders = useBreakReminderSettings(isRunning);

  const library = useTimerLibrary({ timer, saved, setSaved });

  const rooms = useRoomsController({
    focusRoom,
    mode: timer.mode,
    isRunning,
    sequence: timer.sequence,
    currentStep: timer.currentStep,
    getSoundFile,
    startAmbient,
    stopAmbient,
  });

  useLaunchParams({ applySharedTimer: timer.applySharedTimer, handleJoinRoom: rooms.handleJoinRoom, setActiveMainTab });

  const sharing = useTimerSharing({ timer, saved });

  const clearCache = () => clearAllCache({ settings, persistence, timer, library, navigation });

  // Scene background takes priority while a timer (local or room) is running
  const shouldShowScene = (isRunning || focusRoom.currentRoom?.timer) && activeScene !== 'none' && SCENES[activeScene]?.bg;
  const activeBackground = shouldShowScene ? SCENES[activeScene].bg : (previewTheme || theme).bg;

  const normalizedThemeVisibility = Number.isFinite(Number(themeOpacity))
    ? Math.min(1, Math.max(0, Number(themeOpacity)))
    : 1;
  const hideChrome = theme.isCleanMode || cleanMode;

  return (
    <AppShell
      background={activeBackground}
      isSceneBackground={Boolean(shouldShowScene)}
      textColor={(previewTheme || theme).text || 'white'}
      effectiveTheme={effectiveTheme}
      isMusicFooterVisible={media.isMusicFooterVisible}
      backgroundMedia={media.background}
    >
      <AppOverlays
        theme={theme}
        settings={settings}
        persistence={persistence}
        progress={progress}
        breakReminders={breakReminders}
        timer={timer}
        library={library}
        rooms={rooms}
        sharing={sharing}
        onClearCache={clearCache}
      />

      {/* Main Container with Header and Content */}
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '0 12px', position: 'relative', zIndex: 2, opacity: normalizedThemeVisibility, transition: 'opacity 0.3s ease-in-out' }}>
        <AppHeader settings={settings} persistence={persistence} media={media} breakReminders={breakReminders} navigation={navigation} />

        <main id="main-content" tabIndex={-1}>
        <NavigationTabs theme={theme} cleanMode={cleanMode} timer={timer} navigation={navigation} />

        {/* Active Now Indicator - Only show in Focus Rooms tab and not in Clean Mode */}
        {activeMainTab === 'rooms' && !hideChrome && <ActiveUsersIndicator theme={theme} activeUsers={activeUsers} />}

        <ActiveTimerCard theme={theme} timer={timer} timerVisualization={timerVisualization} repeatEnabled={repeatEnabled} setRepeatEnabled={setRepeatEnabled} />

        {!isRunning && time === 0 && !isTransitioning && (
          <IdlePanels theme={theme} timer={timer} library={library} saved={saved} navigation={navigation} sharing={sharing} />
        )}

        {/* Main Content - hidden in Clean Mode */}
        {!hideChrome && (
          <MainPanel
            theme={theme}
            timer={timer}
            library={library}
            rooms={rooms}
            persistence={persistence}
            progress={progress}
            navigation={navigation}
            customMusicFiles={settings.customMusicFiles}
            activeBackground={activeBackground}
          />
        )}
        </main>
      </div>

      <AppBottomLayers theme={theme} settings={settings} library={library} rooms={rooms} />
    </AppShell>
  );
}
