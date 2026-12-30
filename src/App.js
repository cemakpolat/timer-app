import React, { useMemo, useState } from 'react';
import './styles/global.css';
import './styles/ui.css';
import { DesignProvider, useDesignEngine } from './design/DesignContext';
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
import AssistantLauncher from './features/assistant/AssistantLauncher';
import useAssistantSettings from './features/assistant/assistantSettings';
import { useAssistantToolGroup } from './features/assistant/toolRegistry';
import { buildAppTools } from './features/assistant/appTools';
import { buildFeatureTools } from './features/assistant/featureTools';
import { loadCustomScenes } from './features/assistant/contentStore';
import { getRoomPhaseAmbience } from './utils/stepAmbience';
import useFollowRoomAmbience from './features/rooms/useFollowRoomAmbience';

// Assistant-created scenes are stored as data and merged into SCENES once at startup.
loadCustomScenes();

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

  // Design tokens resolve on top of the theme (and a hovered preview theme)
  const designThemeInput = useMemo(
    () => (previewTheme ? { ...previewTheme, borderRadius: effectiveTheme.borderRadius } : effectiveTheme),
    [previewTheme, effectiveTheme],
  );
  const design = useDesignEngine({ theme: designThemeInput, committedThemeName: theme.name });
  const { uiTheme } = design;

  // Navigation states - Focus Rooms is the primary tab
  const [activeMainTab, setActiveMainTab] = useState('rooms'); // rooms, timer, routines
  const [activeFeatureTab, setActiveFeatureTab] = useState(null); // interval, timerblocks, stopwatch, composite, achievements
  const navigation = { activeMainTab, setActiveMainTab, activeFeatureTab, setActiveFeatureTab };

  const persistence = useAppPersistence(settings);
  const { saved, setSaved, repeatEnabled, setRepeatEnabled, timerVisualization, cleanMode } = persistence;

  // Shared ambience of the current Focus Room phase (same for every member who follows it)
  const { followRoomAmbience, setFollowRoomAmbience } = useFollowRoomAmbience();
  const roomPhaseActive = Boolean(getRoomPhaseAmbience(focusRoom.currentRoom));
  const roomPhase = followRoomAmbience ? getRoomPhaseAmbience(focusRoom.currentRoom) : null;

  const media = useMediaController({
    alarmSoundType: settings.alarmSoundType,
    alarmVolume: settings.alarmVolume,
    ambientSoundType: settings.ambientSoundType,
    ambientVolume: settings.ambientVolume,
    getCustomMusicUrl: settings.getCustomMusicUrl,
    phaseBackdrop: roomPhase?.backdrop || null,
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
    followRoomAmbience,
    setFollowRoomAmbience,
  });

  useLaunchParams({ applySharedTimer: timer.applySharedTimer, handleJoinRoom: rooms.handleJoinRoom, setActiveMainTab });

  const sharing = useTimerSharing({ timer, saved });

  const { settings: assistantSettings } = useAssistantSettings();
  const assistantToolContext = {
    settings, design, navigation, persistence, media, progress, timer, breakReminders, library, rooms, sharing,
    assistant: { allowCreate: assistantSettings.allowCreate },
  };
  useAssistantToolGroup('app', buildAppTools, assistantToolContext);
  useAssistantToolGroup('features', buildFeatureTools, assistantToolContext);

  const clearCache = () => clearAllCache({ settings, persistence, timer, library, navigation });

  // Scene background takes priority while a timer (local or room) is running.
  // A room phase scene wins and also covers custom scenes the member doesn't have locally.
  // During a room phase the local scene mirrors the room step, so it must not bypass the follow toggle.
  const localSceneBg = !roomPhaseActive && (isRunning || focusRoom.currentRoom?.timer) && activeScene !== 'none' ? SCENES[activeScene]?.bg : null;
  const sceneBackground = roomPhase?.scene?.bg || localSceneBg || null;
  const shouldShowScene = Boolean(sceneBackground);
  const activeBackground = sceneBackground || design.resolved.bg;

  const normalizedThemeVisibility = Number.isFinite(Number(themeOpacity))
    ? Math.min(1, Math.max(0, Number(themeOpacity)))
    : 1;
  const hideChrome = theme.isCleanMode || cleanMode;

  return (
    <DesignProvider value={design}>
    <AppShell
      background={activeBackground}
      isSceneBackground={Boolean(shouldShowScene)}
      textColor={design.resolved.text}
      effectiveTheme={uiTheme}
      isMusicFooterVisible={media.isMusicFooterVisible}
      backgroundMedia={media.background}
    >
      <AppOverlays
        theme={uiTheme}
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
      <div className="app-content" style={{ maxWidth: 600, margin: '0 auto', padding: '0 12px', position: 'relative', zIndex: 2, opacity: normalizedThemeVisibility, transition: 'opacity 0.3s ease-in-out' }}>
        <AppHeader theme={uiTheme} settings={settings} persistence={persistence} media={media} breakReminders={breakReminders} navigation={navigation} />

        <main id="main-content" tabIndex={-1}>
        <NavigationTabs theme={uiTheme} cleanMode={cleanMode} timer={timer} navigation={navigation} />

        {/* Active Now Indicator - Only show in Focus Rooms tab and not in Clean Mode */}
        {activeMainTab === 'rooms' && !hideChrome && <ActiveUsersIndicator theme={uiTheme} activeUsers={activeUsers} />}

        <ActiveTimerCard theme={uiTheme} timer={timer} timerVisualization={timerVisualization} repeatEnabled={repeatEnabled} setRepeatEnabled={setRepeatEnabled} />

        {!isRunning && time === 0 && !isTransitioning && (
          <IdlePanels theme={uiTheme} timer={timer} library={library} saved={saved} navigation={navigation} sharing={sharing} />
        )}

        {/* Main Content - hidden in Clean Mode */}
        {!hideChrome && (
          <MainPanel
            theme={uiTheme}
            timer={timer}
            library={library}
            rooms={rooms}
            persistence={persistence}
            progress={progress}
            navigation={navigation}
            sharing={sharing}
            customMusicFiles={settings.customMusicFiles}
            activeBackground={activeBackground}
          />
        )}
        </main>
      </div>

      <AppBottomLayers theme={uiTheme} settings={settings} library={library} rooms={rooms} />
      <AssistantLauncher liftForMusic={media.isMusicFooterVisible} />
    </AppShell>
    </DesignProvider>
  );
}
