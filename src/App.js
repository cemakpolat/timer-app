import React, { useState, useEffect, useRef, useCallback, useMemo, Suspense, lazy } from 'react';
import { RotateCcw, Clock, Zap, X, ChevronRight, Users, ListChecks } from 'lucide-react';
import './styles/global.css';
import { ModalProvider } from './context/ModalContext';
import { ToastProvider } from './context/ToastContext';
import usePresence from './hooks/usePresence';
import useFocusRoom from './hooks/useFocusRoom';
import useBackgroundImages from './hooks/useBackgroundImages';
import useSlideSets from './hooks/useSlideSets';
import useBackgroundVideos from './hooks/useBackgroundVideos';
import useBreakReminders from './hooks/useBreakReminders';
import useMusicLibrary from './hooks/useMusicLibrary';
import useMusicPlayerState from './hooks/useMusicPlayerState';
import useRealtimeServiceReady from './hooks/useRealtimeServiceReady';
import useRoomFlow from './hooks/useRoomFlow';
import useThemeManager from './hooks/useThemeManager';
import useBackgroundTransitionLayers from './hooks/useBackgroundTransitionLayers';
import useCompletionTracking from './hooks/useCompletionTracking';
import useAppDataManagement from './hooks/useAppDataManagement';
import usePersistentAppState from './hooks/usePersistentAppState';
import { useNotifications } from './hooks/useNotifications';
import { performMigration, migrateLegacySavedTimers } from './services/migrationService';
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
import { downloadICSFile, generateGoogleCalendarURL } from './services/calendar/calendarService';
import { formatDate } from './utils/formatters';
import { AMBIENT_SOUNDS, THEMES as IMPORTED_THEMES } from './utils/constants';
import { getWeatherEffectLabel } from './utils/weatherEffects';
import { useSound } from './hooks/useSound';
import shareService from './services/shareService';
import useSettings from './hooks/useSettings';
import WeatherEffect from './components/WeatherEffect';
import { DEFAULT_SLIDE_TRANSITION, normalizeSlideTransition } from './utils/slideTransitions';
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

const REDUCED_MOTION_PROFILE = {
  key: 'reduced-fade',
  durationMs: 420,
  easing: 'ease-out',
  incomingHiddenTransform: 'none',
  outgoingHiddenTransform: 'none',
  incomingHiddenFilter: 'none',
  outgoingHiddenFilter: 'none',
  incomingHiddenClipPath: 'inset(0% round 0px)',
  outgoingHiddenClipPath: 'inset(0% round 0px)',
  visibleTransform: 'none',
  visibleFilter: 'none',
  visibleClipPath: 'inset(0% round 0px)',
};

const SLIDE_TRANSITION_PROFILES = {
  fade: {
    key: 'fade',
    durationMs: 1600,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  dissolve: {
    key: 'dissolve',
    durationMs: 2200,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'dip-neutral': {
    key: 'dip-neutral',
    durationMs: 1900,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'brightness(0.9) contrast(0.95)',
    outgoingHiddenFilter: 'brightness(0.9) contrast(0.95)',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'luma-fade': {
    key: 'luma-fade',
    durationMs: 2000,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'brightness(0.95)',
    outgoingHiddenFilter: 'brightness(0.95)',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'blur-blend': {
    key: 'blur-blend',
    durationMs: 1900,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'blur(6px)',
    outgoingHiddenFilter: 'blur(4px)',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'zoom-in-soft': {
    key: 'zoom-in-soft',
    durationMs: 1700,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1.04)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'zoom-out-soft': {
    key: 'zoom-out-soft',
    durationMs: 1700,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(0.96)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'drift-up-soft': {
    key: 'drift-up-soft',
    durationMs: 1650,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 18px, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, -10px, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'drift-side-soft': {
    key: 'drift-side-soft',
    durationMs: 1650,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(18px, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(-10px, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'contrast-soft': {
    key: 'contrast-soft',
    durationMs: 1700,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'contrast(0.82) saturate(0.82)',
    outgoingHiddenFilter: 'contrast(0.88) saturate(0.88)',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'mask-soft': {
    key: 'mask-soft',
    durationMs: 2200,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(16% round 28px)',
    outgoingHiddenClipPath: 'inset(8% round 18px)',
  },
};

const withVisibleState = (profile) => ({
  ...profile,
  visibleTransform: 'translate3d(0, 0, 0) scale(1)',
  visibleFilter: 'none',
  visibleClipPath: 'inset(0% round 0px)',
});

const getSlideTransitionProfile = (transition, prefersReducedMotion, currentLayerType = 'none', incomingLayerType = 'none') => {
  if (prefersReducedMotion) {
    return REDUCED_MOTION_PROFILE;
  }

  const normalized = normalizeSlideTransition(transition);
  if (normalized === 'adaptive-soft') {
    if (currentLayerType === 'image' && incomingLayerType === 'video') {
      return withVisibleState(SLIDE_TRANSITION_PROFILES['dip-neutral']);
    }

    if (currentLayerType === 'video' && incomingLayerType === 'image') {
      return withVisibleState(SLIDE_TRANSITION_PROFILES['luma-fade']);
    }

    if (currentLayerType === 'video' && incomingLayerType === 'video') {
      return withVisibleState(SLIDE_TRANSITION_PROFILES.fade);
    }

    return withVisibleState(SLIDE_TRANSITION_PROFILES.dissolve);
  }

  return withVisibleState(SLIDE_TRANSITION_PROFILES[normalized] || SLIDE_TRANSITION_PROFILES[DEFAULT_SLIDE_TRANSITION]);
};

const getBackgroundLayerTransitionStyle = ({ layerVisible, isIncoming, profile, noTransition = false }) => {
  // noTransition suppresses CSS animation for the atomic slot-swap at the end
  // of a crossfade so the current-layer div doesn't re-animate 0→1.
  const transition = noTransition ? 'none' : [
    `opacity ${profile.durationMs}ms ${profile.easing}`,
    `transform ${profile.durationMs}ms ${profile.easing}`,
    `filter ${profile.durationMs}ms ${profile.easing}`,
    `clip-path ${profile.durationMs}ms ${profile.easing}`,
  ].join(', ');

  return {
    opacity: layerVisible ? 1 : 0,
    transform: layerVisible
      ? profile.visibleTransform
      : (isIncoming ? profile.incomingHiddenTransform : profile.outgoingHiddenTransform),
    filter: layerVisible
      ? profile.visibleFilter
      : (isIncoming ? profile.incomingHiddenFilter : profile.outgoingHiddenFilter),
    clipPath: layerVisible
      ? profile.visibleClipPath
      : (isIncoming ? profile.incomingHiddenClipPath : profile.outgoingHiddenClipPath),
    transition,
    willChange: 'opacity, transform, filter, clip-path',
  };
};

// Lazy-loaded components
const FocusRoomsPanel = lazy(() => import('./components/panels/FocusRoomsPanel'));
const AchievementsPanel = lazy(() => import('./components/panels/AchievementsPanel'));
const RoomTemplateSelector = lazy(() => import('./components/panels/RoomTemplateSelector'));
const RoutinesPanel = lazy(() => import('./components/panels/RoutinesPanel'));

// Use themes from constants with isDefault flag
const DEFAULT_THEMES = IMPORTED_THEMES.map((theme) => ({
  ...theme,
  text: theme.text || '#ffffff',
  isDefault: true
}));

// Initial default timers for local storage
const defaultSavedTimers = [
  { name: 'Pomodoro', duration: 25, unit: 'min', min: 25, color: '#ef4444', group: 'Work', scene: 'deepWork' },
  { name: 'Short Break', duration: 5, unit: 'min', min: 5, color: '#10b981', group: 'Work', scene: 'coffee' },
  { name: 'Deep Work', duration: 50, unit: 'min', min: 50, color: '#8b5cf6', group: 'Work', scene: 'deepWork' },
  { name: 'Routine', duration: 30, unit: 'min', min: 30, color: '#f59e0b', group: 'Fitness', scene: 'exercise' }
];

// accentInputStyle removed (unused) to satisfy lint rules

export default function TimerApp() {
  // Track realtime service readiness and music footer visibility via shared hooks.
  const serviceReady = useRealtimeServiceReady();
  const { currentLabel: currentMusicLabel } = useMusicPlayerState();
  const isMusicFooterVisible = Boolean(currentMusicLabel);

  // Use real presence hook (only when service is ready)
  const { activeUsers: realActiveUsers } = usePresence({
    enableHeartbeat: serviceReady,
    heartbeatInterval: 60000
  });

  // Use focus room hook
  const {
    rooms,
    currentRoom,
    messages,
    loading: roomsLoading,
    fetchRooms,
    createRoom,
    joinRoom,
    leaveRoom,
    deleteRoom,
    updateRoomSettings,
    sendMessage,
    startTimer: startRoomTimer,
    extendTimer: extendRoomTimer,
    getParticipantCount,
    isRoomFull
  } = useFocusRoom();

  // Force re-render for room timer countdown
  const [, forceUpdate] = useState(0);
  const {
    themes,
    setThemes,
    theme,
    setTheme,
    customBorderRadius,
    setCustomBorderRadius,
    themeOpacity,
    setThemeOpacity,
    effectiveTheme,
    setShowThemes,
    previewTheme,
    showColorPicker,
    setShowColorPicker,
    editingTheme,
    setEditingTheme,
    newThemeName,
    setNewThemeName,
    newThemeBg,
    setNewThemeBg,
    newThemeCard,
    setNewThemeCard,
    newThemeAccent,
    setNewThemeAccent,
    newThemeText,
    setNewThemeText,
    showDeleteThemeModal,
    setShowDeleteThemeModal,
    themeToDelete,
    setThemeToDelete,
    saveCustomTheme,
    deleteTheme,
  } = useThemeManager(DEFAULT_THEMES);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showWorldClocks, setShowWorldClocks] = useState(false);

  // Settings states
  const [showSettings, setShowSettings] = useState(false);
  const [showClearCacheModal, setShowClearCacheModal] = useState(false);
  const [settingsView, setSettingsView] = useState('main'); // 'main', 'themes', 'weather', 'sound', 'animations'

  // Ref for settings panel to handle click outside
  const settingsPanelRef = useRef(null);

  // Navigation states - RESTRUCTURED: Focus Rooms is now primary
  const [activeMainTab, setActiveMainTab] = useState('rooms'); // rooms, timer, stats (elevated focus rooms to primary)
  const [activeFeatureTab, setActiveFeatureTab] = useState(null); // timer, interval, stopwatch, composite, achievements, scenes
  const [showTemplateSelector, setShowTemplateSelector] = useState(false); // Show room template selector
  const [selectedTemplate, setSelectedTemplate] = useState(null); // Selected template for room creation


  const {
    saved,
    setSaved,
    history,
    setHistory,
    repeatEnabled,
    setRepeatEnabled,
    timerVisualization,
    setTimerVisualization,
    cleanMode,
    toggleCleanMode,
    currentStreak,
    setCurrentStreak,
    lastCompletionDate,
    setLastCompletionDate,
    totalCompletions,
    setTotalCompletions,
    achievements,
    setAchievements,
    firstTimerDate,
    setFirstTimerDate,
    monthlyStats,
    setMonthlyStats,
    dailyChallenge,
    setDailyChallenge,
    timeCapsules,
    setTimeCapsules,
    resetPersistentState,
  } = usePersistentAppState(defaultSavedTimers);

  const [showShareModal, setShowShareModal] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const [calendarExportRoom, setCalendarExportRoom] = useState(null); // Task 5: Calendar export modal state
  const [editingWeather, setEditingWeather] = useState(null);

  // Perform migration of legacy savedSequences to new customTimers format on app load
  const savedRef = useRef(saved);
  useEffect(() => {
    try {
      const legacySavedSequences = savedRef.current.filter(t => t.isSequence) || [];
      if (legacySavedSequences.length > 0) {
        const result = performMigration(legacySavedSequences);
        if (result.success) {
          console.log(`✓ Migration successful: ${result.migratedCount} sequences migrated to customTimers`);
        }
      }

      // Also migrate legacy simple timers (non-sequence saved items)
      const legacySimple = savedRef.current.filter(t => !t.isSequence) || [];
      if (legacySimple.length > 0) {
        try {
          const res2 = migrateLegacySavedTimers(legacySimple);
          if (res2.migrated && res2.migrated > 0) {
            console.log(`✓ Migrated ${res2.migrated} legacy simple timers into customTimers`);
          }
        } catch (err) {
          console.warn('Legacy simple timers migration failed:', err);
        }
      }
    } catch (err) {
      console.error('Error during migration:', err);
    }
  }, []); // Only run once on mount

  // NOTE: handleComplete is defined later; we'll update the ref after it's created

  // Task 5: Calendar export handlers
  const handleExportToICS = (room) => {
    console.log('handleExportToICS called with room:', room?.name);
    try {
      downloadICSFile(room);
      console.log('downloadICSFile completed successfully');
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Calendar file downloaded', type: 'success', ttl: 3000 } }));
      setCalendarExportRoom(null);
    } catch (err) {
      console.error('Error exporting to ICS:', err);
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Failed to export calendar file: ' + err.message, type: 'error', ttl: 5000 } }));
    }
  };

  const handleExportToGoogleCalendar = (room) => {
    try {
      const url = generateGoogleCalendarURL(room);
      window.open(url, '_blank');
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Opening Google Calendar', type: 'info', ttl: 3000 } }));
      setCalendarExportRoom(null);
    } catch (err) {
      console.error('Error exporting to Google Calendar:', err);
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Failed to open Google Calendar', type: 'error', ttl: 3000 } }));
    }
  };

  const handleShareRoomLink = (room) => {
    try {
      const link = shareService.generateRoomShareLink(room.id);
      navigator.clipboard.writeText(link);
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Room link copied to clipboard', type: 'success', ttl: 3000 } }));
      setCalendarExportRoom(null);
    } catch (err) {
      console.error('Error sharing room link:', err);
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Failed to copy link', type: 'error', ttl: 3000 } }));
    }
  };

  // Use settings hook
  const {
    alarmSoundType,
    setAlarmSoundType,
    alarmVolume,
    setAlarmVolume,
    weatherEffect,
    setWeatherEffect,
    weatherEffectFavorites,
    setWeatherEffectFavorites,
    weatherConfig,
    setWeatherConfig,
    ambientSoundType,
    setAmbientSoundType,
    ambientVolume,
    setAmbientVolume,
    customMusicFiles,
    uploadCustomMusic,
    deleteCustomMusic,
    renameCustomMusic,
    getCustomMusicUrl,
    ensureCustomMusicUrl
  } = useSettings();

  const {
    exportData,
    importData,
  } = useAppDataManagement({
    achievements,
    alarmSoundType,
    alarmVolume,
    ambientSoundType,
    ambientVolume,
    currentStreak,
    firstTimerDate,
    history,
    lastCompletionDate,
    monthlyStats,
    repeatEnabled,
    saved,
    setAchievements,
    setAlarmSoundType,
    setAlarmVolume,
    setAmbientSoundType,
    setAmbientVolume,
    setCurrentStreak,
    setFirstTimerDate,
    setHistory,
    setLastCompletionDate,
    setMonthlyStats,
    setRepeatEnabled,
    setSaved,
    setTheme,
    setTimeCapsules,
    setTotalCompletions,
    setWeatherEffect,
    setWeatherEffectFavorites,
    themeName: theme.name,
    themes,
    timeCapsules,
    totalCompletions,
    weatherEffect,
    weatherEffectFavorites,
  });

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
  } = useMusicLibrary();

  // Use background images hook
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
  } = useBackgroundImages();

  // Slide set / slideshow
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
    getActiveSlideSet,
  } = useSlideSets();

  // Background videos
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
  } = useBackgroundVideos();

  // Resolve video URL whenever selectedVideoId changes
  const [videoBackgroundUrl, setVideoBackgroundUrl] = useState(null);
  const [videoBackgroundAssetId, setVideoBackgroundAssetId] = useState(null);
  const [videoAudioEnabled, setVideoAudioEnabled] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('timer-app-video-audio-enabled') || 'false') === true;
    } catch (_) {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('timer-app-video-audio-enabled', JSON.stringify(videoAudioEnabled));
    } catch (_) {}
  }, [videoAudioEnabled]);

  // Loop-fade settings for background videos (persisted to localStorage).
  // enabled: whether the loop-point fade is active.
  // color:   the color that shows through when the video fades out.
  // opacity: how deep the fade goes (0 = no fade, 1 = fully transparent → solid color).
  const [videoLoopFade, setVideoLoopFade] = useState(() => {
    try {
      const stored = localStorage.getItem('timer-app-video-loop-fade');
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          enabled: parsed.enabled !== false,
          color: typeof parsed.color === 'string' ? parsed.color : '#000000',
          opacity: typeof parsed.opacity === 'number' ? Math.max(0, Math.min(1, parsed.opacity)) : 0.85,
          duration: typeof parsed.duration === 'number' ? Math.max(100, Math.min(3000, parsed.duration)) : 800,
        };
      }
    } catch (_) { /* ignore parse errors */ }
    return { enabled: true, color: '#000000', opacity: 0.85, duration: 800 };
  });
  const videoLoopFadeRef = useRef(videoLoopFade);
  useEffect(() => {
    videoLoopFadeRef.current = videoLoopFade;
    try { localStorage.setItem('timer-app-video-loop-fade', JSON.stringify(videoLoopFade)); } catch (_) {}
  }, [videoLoopFade]);
  useEffect(() => {
    let cancelled = false;

    if (!selectedVideoId || selectedVideoId === 'None') {
      setVideoBackgroundUrl(null);
      setVideoBackgroundAssetId(null);
      return undefined;
    }

    getBackgroundVideoUrl(selectedVideoId)
      .then((url) => {
        if (cancelled) {
          if (url) {
            releaseBackgroundVideoUrl(selectedVideoId);
          }
          return;
        }

        setVideoBackgroundUrl(url || null);
        setVideoBackgroundAssetId(url ? selectedVideoId : null);
      })
      .catch(() => {
        if (!cancelled) {
          setVideoBackgroundUrl(null);
          setVideoBackgroundAssetId(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [getBackgroundVideoUrl, releaseBackgroundVideoUrl, selectedVideoId]);

  const ensureBackgroundVideoLoop = useCallback((videoElement, shouldLoop = true, shouldMute = true) => {
    if (!videoElement) {
      return;
    }

    videoElement.loop = shouldLoop;
    videoElement.defaultMuted = shouldMute;
    videoElement.muted = shouldMute;
    videoElement.playsInline = true;

    if (videoElement.ended) {
      videoElement.currentTime = 0;
    }

    if (videoElement.paused) {
      videoElement.play().catch(() => {
        if (!shouldMute) {
          // Unmuted autoplay can be blocked; retry muted so the background still plays.
          videoElement.defaultMuted = true;
          videoElement.muted = true;
          videoElement.play().catch(() => {});
        }
      });
    }
  }, []);

  useEffect(() => {
    if (!selectedVideoId || selectedVideoId === 'None') {
      return;
    }

    if (selectedBackgroundId && selectedBackgroundId !== 'None') {
      setSelectedBackgroundId('None');
    }

    if (activeSlideSetId) {
      setActiveSlideSetId(null);
    }
  }, [
    activeSlideSetId,
    selectedBackgroundId,
    selectedVideoId,
    setActiveSlideSetId,
    setSelectedBackgroundId,
  ]);

  // Notifications (used by break reminders for browser notifications)
  const { isGranted: notificationsGranted, sendNotification, requestPermission: requestNotificationPermission } = useNotifications();


  // Track the current slide index and URL for the active slide set
  const currentSlideIndexRef = useRef(0);
  const [slideshowImageUrl, setSlideshowImageUrl] = useState(null);
  const [slideshowImageAssetId, setSlideshowImageAssetId] = useState(null);
  const [slideshowVideoUrl, setSlideshowVideoUrl] = useState(null);
  const [slideshowVideoAssetId, setSlideshowVideoAssetId] = useState(null);
  const slideshowTimerRef = useRef(null);
  const activeSlideSetRef = useRef(null);
  const advanceSlideRef = useRef(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applyPreference = () => {
      setPrefersReducedMotion(mediaQuery.matches);
    };

    applyPreference();

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', applyPreference);
      return () => {
        mediaQuery.removeEventListener('change', applyPreference);
      };
    }

    mediaQuery.addListener(applyPreference);
    return () => {
      mediaQuery.removeListener(applyPreference);
    };
  }, []);

  // Slideshow effect: advance slides on interval whenever a slide set is active
  useEffect(() => {
    const activeSet = getActiveSlideSet();
    activeSlideSetRef.current = activeSet;
    let cancelled = false;

    // Clear any running timer first
    if (slideshowTimerRef.current) {
      clearTimeout(slideshowTimerRef.current);
      slideshowTimerRef.current = null;
    }

    if (!activeSet || activeSet.mediaItems.length === 0) {
      setSlideshowImageUrl(null);
      setSlideshowImageAssetId(null);
      setSlideshowVideoUrl(null);
      setSlideshowVideoAssetId(null);
      advanceSlideRef.current = null;
      return;
    }

    const showSlide = async (idx) => {
      const liveSet = activeSlideSetRef.current;
      if (!liveSet || liveSet.mediaItems.length === 0) {
        return;
      }

      const slideIndex = idx % liveSet.mediaItems.length;
      const mediaItem = liveSet.mediaItems[slideIndex];
      currentSlideIndexRef.current = slideIndex;

      try {
        if (mediaItem.type === 'video') {
          const url = await getBackgroundVideoUrl(mediaItem.assetId);

          if (cancelled) {
            if (url) {
              releaseBackgroundVideoUrl(mediaItem.assetId);
            }
            return;
          }

          setSlideshowVideoUrl(url || null);
          setSlideshowVideoAssetId(url ? mediaItem.assetId : null);
          setSlideshowImageUrl(null);
          setSlideshowImageAssetId(null);

          // Video slides advance on ended event, not by interval timer.
          if (slideshowTimerRef.current) {
            clearTimeout(slideshowTimerRef.current);
            slideshowTimerRef.current = null;
          }
        } else {
          const url = await getBackgroundImageUrl(mediaItem.assetId);

          if (cancelled) {
            if (url) {
              releaseBackgroundImageUrl(mediaItem.assetId);
            }
            return;
          }

          setSlideshowImageUrl(url || null);
          setSlideshowImageAssetId(url ? mediaItem.assetId : null);
          setSlideshowVideoUrl(null);
          setSlideshowVideoAssetId(null);

          // Image slides still use configured interval.
          if (slideshowTimerRef.current) {
            clearTimeout(slideshowTimerRef.current);
          }

          slideshowTimerRef.current = setTimeout(() => {
            const nextIndex = (slideIndex + 1) % liveSet.mediaItems.length;
            showSlide(nextIndex);
          }, (liveSet.intervalSec || 5) * 1000);
        }
      } catch {
        if (!cancelled) {
          setSlideshowImageUrl(null);
          setSlideshowImageAssetId(null);
          setSlideshowVideoUrl(null);
          setSlideshowVideoAssetId(null);
        }
      }
    };

    const goToNextSlide = () => {
      const liveSet = activeSlideSetRef.current;
      if (!liveSet || liveSet.mediaItems.length === 0) {
        return;
      }

      if (slideshowTimerRef.current) {
        clearTimeout(slideshowTimerRef.current);
        slideshowTimerRef.current = null;
      }

      const nextIndex = (currentSlideIndexRef.current + 1) % liveSet.mediaItems.length;
      showSlide(nextIndex);
    };

    advanceSlideRef.current = goToNextSlide;

    showSlide(0);
    currentSlideIndexRef.current = 0;

    return () => {
      cancelled = true;

      if (slideshowTimerRef.current) {
        clearTimeout(slideshowTimerRef.current);
        slideshowTimerRef.current = null;
      }

      advanceSlideRef.current = null;
      activeSlideSetRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeSlideSetId,
    getActiveSlideSet,
    getBackgroundImageUrl,
    getBackgroundVideoUrl,
    releaseBackgroundImageUrl,
    releaseBackgroundVideoUrl,
  ]);

  // State to hold the currently loaded background image URL
  const [backgroundImageUrl, setBackgroundImageUrl] = useState(null);
  const [backgroundImageAssetId, setBackgroundImageAssetId] = useState(null);

  // Load background image URL when selectedBackgroundId changes
  useEffect(() => {
    let cancelled = false;

    const loadBackgroundImage = async () => {
      if (selectedBackgroundId === 'None' || !selectedBackgroundId) {
        setBackgroundImageUrl(null);
        setBackgroundImageAssetId(null);
      } else {
        try {
          const url = await getBackgroundImageUrl(selectedBackgroundId);

          if (cancelled) {
            if (url) {
              releaseBackgroundImageUrl(selectedBackgroundId);
            }
            return;
          }

          setBackgroundImageUrl(url);
          setBackgroundImageAssetId(url ? selectedBackgroundId : null);
        } catch (error) {
          console.error('Failed to load background image:', error);
          if (!cancelled) {
            setBackgroundImageUrl(null);
            setBackgroundImageAssetId(null);
          }
        }
      }
    };

    loadBackgroundImage();
    return () => {
      cancelled = true;
    };
  }, [getBackgroundImageUrl, releaseBackgroundImageUrl, selectedBackgroundId]);

  const activeSlideTransition = useMemo(() => {
    if (!activeSlideSetId) {
      return DEFAULT_SLIDE_TRANSITION;
    }

    const set = slideSets.find((item) => item.id === activeSlideSetId);
    return normalizeSlideTransition(set?.transition);
  }, [activeSlideSetId, slideSets]);

  const activeTransitionTimingProfile = useMemo(() => (
    getSlideTransitionProfile(activeSlideTransition, prefersReducedMotion)
  ), [activeSlideTransition, prefersReducedMotion]);

  const {
    currentBackgroundLayer,
    incomingBackgroundLayer,
    setIncomingBackgroundReady,
    currentBackgroundLayerRef,
    incomingBackgroundLayerRef,
  } = useBackgroundTransitionLayers({
    backgroundImageUrl,
    backgroundImageAssetId,
    videoBackgroundUrl,
    videoBackgroundAssetId,
    slideshowImageUrl,
    slideshowImageAssetId,
    slideshowVideoUrl,
    slideshowVideoAssetId,
    releaseBackgroundImageUrl,
    releaseBackgroundVideoUrl,
    crossfadeMs: activeTransitionTimingProfile.durationMs,
  });

  const activeTransitionProfile = useMemo(() => (
    getSlideTransitionProfile(
      activeSlideTransition,
      prefersReducedMotion,
      currentBackgroundLayer?.type,
      incomingBackgroundLayer?.type,
    )
  ), [
    activeSlideTransition,
    currentBackgroundLayer?.type,
    incomingBackgroundLayer?.type,
    prefersReducedMotion,
  ]);

  // Use sound hook
  const {
    playAlarm,
    startAmbient,
    stopAmbient,
    ambientAudioRef
  } = useSound({
    alarmType: alarmSoundType,
    alarmVolume,
    ambientType: ambientSoundType,
    ambientVolume
  });

  // Helper function to get sound file from ambient sound type
  const getSoundFile = useCallback((soundType) => {
    if (soundType === 'None') return null;
    
    // Check if it's a custom music file
    if (soundType.startsWith('custom_')) {
      const fileId = soundType.replace('custom_', '');
      return getCustomMusicUrl(fileId);
    }
    
    // Check built-in ambient sounds
    const soundConfig = AMBIENT_SOUNDS.find(s => s.name === soundType);
    console.log('[getSoundFile] Looking for:', soundType, '-> Found:', soundConfig ? soundConfig.file : null, 'in list:', AMBIENT_SOUNDS.map(s => s.name));
    return soundConfig ? soundConfig.file : null;
  }, [getCustomMusicUrl]);

  // Use real active users from presence hook
  const activeUsers = realActiveUsers;

  const [showCapsuleInput, setShowCapsuleInput] = useState(false);
  const [capsuleMessage, setCapsuleMessage] = useState('');
  const {
    achievementDefinitions,
    showAchievement,
    showCapsuleNotification,
    dismissCapsuleNotification,
    addToHistory,
    createTimeCapsule: saveTimeCapsule,
  } = useCompletionTracking({
    history,
    setHistory,
    currentStreak,
    setCurrentStreak,
    lastCompletionDate,
    setLastCompletionDate,
    totalCompletions,
    setTotalCompletions,
    achievements,
    setAchievements,
    firstTimerDate,
    setFirstTimerDate,
    setMonthlyStats,
    dailyChallenge,
    setDailyChallenge,
    timeCapsules,
    setTimeCapsules,
  });


  const chatInputRef = useRef(null);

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
    addToHistory,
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
    resetTimerState,
  } = timer;

  // Break reminders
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


  const library = useTimerLibrary({ timer, saved, setSaved });
  const {
    editingTimer,
    showEditTimerModal,
    saveSequence,
    openEditTimer,
    closeEditTimer,
    saveEditedTimer,
    cloneTemplateForEditing,
    resetTimerLibraryState,
    collapsedGroups,
    setCollapsedGroups,
    confirmDelete,
  } = library;

  const {
    showRoomSettings,
    setShowRoomSettings,
    showRoomExpirationModal,
    setShowRoomExpirationModal,
    timerExpired,
    setTimerExpired,
    showCreateRoomModal,
    setShowCreateRoomModal,
    prefillTemplateId,
    setPrefillTemplateId,
    handleSaveRoomSettings,
    handleExtendTimer,
    handleCloseRoom,
    handleJoinRoom,
    handleCreateRoom,
    handleSelectTemplate,
    handleCreateRoomFromTemplate,
  } = useRoomFlow({
    currentRoom,
    updateRoomSettings,
    fetchRooms,
    extendRoomTimer,
    leaveRoom,
    joinRoom,
    createRoom,
    rooms,
    mode,
    isRunning,
    sequence,
    currentStep,
    startRoomTimer,
    selectedTemplate,
    setSelectedTemplate,
    setShowTemplateSelector,
  });


  // Track which rooms have had their ambient music started to avoid re-triggering
  const ambientStartedRoomsRef = useRef(new Set());

  // Auto-start ambient music when joining a room with ambient configured (separate from timer logic)
  useEffect(() => {
    if (currentRoom?.id && currentRoom.ambientAutoStart && currentRoom.ambientSound) {
      // Only start once per room to avoid repeated calls
      if (!ambientStartedRoomsRef.current.has(currentRoom.id)) {
        try {
          const sf = getSoundFile(currentRoom.ambientSound);
          if (sf) {
            console.log(`Starting ambient for room ${currentRoom.id}:`, currentRoom.ambientSound);
            startAmbient(sf);
            ambientStartedRoomsRef.current.add(currentRoom.id);
          }
        } catch (e) {
          console.warn('Failed to auto-start room ambient:', e);
        }
      }
    } else if (currentRoom === null) {
      // When leaving a room, stop ambient and clear the tracking set
      try {
        stopAmbient();
      } catch (e) {}
      ambientStartedRoomsRef.current.clear();
    }
  }, [currentRoom, getSoundFile, startAmbient, stopAmbient]);

  useEffect(() => {
    if (currentRoom?.timer) {
      const interval = setInterval(() => {
        // Check if timer has expired
        const timeRemainingSec = Math.max(0, Math.floor((currentRoom.timer.endsAt - Date.now()) / 1000));
        // Multi-step room timers carry the whole sequence in timer.endsAt, so every
        // client derives the current step locally and nobody writes the next step.
        if (timeRemainingSec === 0 && !timerExpired) {
          setTimerExpired(true);
          setShowRoomExpirationModal(true);
        }
        forceUpdate(n => n + 1);
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setTimerExpired(false);
      setShowRoomExpirationModal(false);
    }
  }, [
    currentRoom?.timer,
    timerExpired,
    setTimerExpired,
    setShowRoomExpirationModal
  ]);


  // Handle clicks outside settings panel to close it
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showSettings && settingsPanelRef.current && !settingsPanelRef.current.contains(event.target)) {
        setShowSettings(false);
      }
    };

    if (showSettings) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showSettings]);

  // Update active users count every 30 seconds with realistic variation
  // Active users now managed by usePresence hook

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

  // Clear all cache and reset to default state
  const clearAllCache = () => {
    try {
      // Clear localStorage
      localStorage.clear();
      
      // Reset all state to defaults
      resetPersistentState();
      setTheme(DEFAULT_THEMES[0]);
      setThemes([...DEFAULT_THEMES]);
      setCollapsedGroups({});
      resetTimerState();
      
      
      // Reset UI states
      setActiveMainTab('rooms');
      setActiveFeatureTab(null);
      resetTimerLibraryState();
      setShowThemes(false);
      setShowSettings(false);
      
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: '✅ Cache cleared! App reset to initial state.', type: 'success', ttl: 3000 } }));
      setShowClearCacheModal(false);
    } catch (error) {
      console.error('Failed to clear cache:', error);
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: '❌ Failed to clear cache', type: 'error', ttl: 3000 } }));
    }
  };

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

  // Time capsule functions
  const createTimeCapsule = () => {
    if (!saveTimeCapsule(capsuleMessage)) return;

    setCapsuleMessage('');
    setShowCapsuleInput(false);
  };


    // Smart suggestions based on history
    const getSmartSuggestions = useCallback(() => {
        if (history.length < 3) return [];

        const suggestions = [];

        // Analyze completion times
        const morningCompletions = history.filter(h => {
            const hour = new Date(h.completedAt).getHours();
            return hour >= 6 && hour < 12;
        }).length;

        const afternoonCompletions = history.filter(h => {
            const hour = new Date(h.completedAt).getHours();
            return hour >= 12 && hour < 18;
        }).length;

        const eveningCompletions = history.filter(h => {
            const hour = new Date(h.completedAt).getHours();
            return hour >= 18 && hour < 24;
        }).length;

        // Time of day suggestion
        if (morningCompletions > afternoonCompletions && morningCompletions > eveningCompletions) {
            suggestions.push({ icon: '🌅', text: `You're ${Math.round((morningCompletions / history.length) * 100)}% more productive in the morning` });
        } else if (eveningCompletions > morningCompletions && eveningCompletions > afternoonCompletions) {
            suggestions.push({ icon: '🌙', text: `You focus best in the evening (${Math.round((eveningCompletions / history.length) * 100)}% of completions)` });
        }

        // Average session length
        const avgSeconds = history.reduce((sum, h) => sum + (h.totalSeconds || 0), 0) / history.length;
        const avgMins = Math.round(avgSeconds / 60);
        if (avgMins > 0) {
            suggestions.push({ icon: '⏱️', text: `Your average session is ${avgMins} minutes` });
        }

        // Day of week pattern
        const dayCompletions = {};
        history.forEach(h => {
            const day = new Date(h.completedAt).getDay();
            dayCompletions[day] = (dayCompletions[day] || 0) + 1;
        });
        const bestDay = Object.entries(dayCompletions).sort((a, b) => b[1] - a[1])[0];
        if (bestDay) {
            const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            suggestions.push({ icon: '📅', text: `${dayNames[bestDay[0]]} is your most productive day` });
        }

        // Motivational based on streak
        if (currentStreak >= 3) {
            suggestions.push({ icon: '🔥', text: `Keep it up! ${currentStreak} day streak is impressive` });
        }

        return suggestions.slice(0, 3); // Max 3 suggestions
    }, [history, currentStreak]);

    // Timer management effect - removed unused calculateTotalRemaining function


  // Determine which background to use (scene takes priority when timer is running)
  // Determine if we should show a scene background
  const shouldShowScene = (isRunning || currentRoom?.timer) && activeScene !== 'none' && SCENES[activeScene]?.bg;
  
  const baseBackground = shouldShowScene ? SCENES[activeScene].bg : (previewTheme || theme).bg;
  const activeBackground = baseBackground;

  // Per-video loop-fade state tracked without React re-renders.
  // Each looping background video fades to transparent briefly at its loop point
  // so the cut from end→start is invisible rather than a hard jump.
  const videoLoopStateMap = useRef(new WeakMap());
  const handleVideoLoopFade = useCallback((e) => {
    const settings = videoLoopFadeRef.current;
    if (!settings.enabled) {
      return;
    }

    const video = e.currentTarget;
    if (!video.duration || isNaN(video.duration) || video.duration < 2.0) {
      return;
    }

    let state = videoLoopStateMap.current.get(video);
    if (!state) {
      state = { isFading: false };
      videoLoopStateMap.current.set(video, state);
    }

    const timeLeft = video.duration - video.currentTime;
    // minOpacity: how transparent the video gets at the loop point.
    // settings.opacity=1 → fully transparent; settings.opacity=0 → no change.
    const minOpacity = (1 - settings.opacity).toString();

    if (timeLeft < 0.9 && !state.isFading) {
      state.isFading = true;
      video.style.opacity = minOpacity;
    } else if (video.currentTime < 0.5 && state.isFading) {
      state.isFading = false;
      video.style.opacity = '1';
    }
  }, []);  // videoLoopFadeRef is a stable ref — no dep needed

  const renderBackgroundLayer = useCallback((layer, key, isIncoming = false) => {
    if (!layer || layer.type === 'none' || !layer.src) {
      return null;
    }

    const transitionStyle = getBackgroundLayerTransitionStyle({
      layerVisible: Boolean(layer.visible),
      isIncoming,
      profile: activeTransitionProfile,
      noTransition: Boolean(layer.noTransition),
    });

    const isSlideSetVideoLayer = Boolean(
      activeSlideSetId
      && slideshowVideoUrl
      && layer.type === 'video'
      && layer.src === slideshowVideoUrl
    );

    if (layer.type === 'image') {
      return (
        <div
          key={key}
          className="app-background-layer"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundImage: `url(${layer.src})`,
            backgroundPosition: 'center',
            backgroundSize: 'cover',
            backgroundRepeat: 'no-repeat',
            ...transitionStyle,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        />
      );
    }

    // Wrap the video in a div so the crossfade transitionStyle (opacity, transform,
    // filter, clip-path) lives on the wrapper, and the inner video element can
    // independently manage its own opacity for the smooth loop-point fade — without
    // the two animation systems fighting over the same CSS property.
    // The wrapper's backgroundColor shows through when the inner video fades out.
    const loopFadeSettings = videoLoopFadeRef.current;
    const shouldMuteVideoLayer = isIncoming || !videoAudioEnabled;
    const wrapperBg = (!isSlideSetVideoLayer && loopFadeSettings.enabled)
      ? loopFadeSettings.color
      : undefined;
    return (
      <div
        key={key}
        className="app-background-layer"
        style={{
          position: 'fixed',
          inset: 0,
          overflow: 'hidden',
          backgroundColor: wrapperBg,
          ...transitionStyle,
          zIndex: 0,
          pointerEvents: 'none',
        }}
      >
        <video
          autoPlay
          muted={shouldMuteVideoLayer}
          defaultMuted={shouldMuteVideoLayer}
          loop={!isSlideSetVideoLayer}
          playsInline
          preload="auto"
          onLoadedMetadata={(e) => {
            ensureBackgroundVideoLoop(e.currentTarget, !isSlideSetVideoLayer, shouldMuteVideoLayer);
          }}
          onCanPlay={(e) => {
            ensureBackgroundVideoLoop(e.currentTarget, !isSlideSetVideoLayer, shouldMuteVideoLayer);

            if (
              isIncoming
              && incomingBackgroundLayerRef.current
              && incomingBackgroundLayerRef.current.type === 'video'
              && incomingBackgroundLayerRef.current.src === layer.src
            ) {
              setIncomingBackgroundReady(true);
            }
          }}
          onEnded={() => {
            if (
              isSlideSetVideoLayer
              && layer.visible
              && currentBackgroundLayerRef.current
              && currentBackgroundLayerRef.current.type === 'video'
              && currentBackgroundLayerRef.current.src === layer.src
            ) {
              advanceSlideRef.current?.();
            }
          }}
          onTimeUpdate={!isSlideSetVideoLayer ? handleVideoLoopFade : undefined}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            // Separate from the crossfade opacity on the parent div.
            // handleVideoLoopFade drives this directly via DOM to avoid re-renders.
            opacity: 1,
            transition: `opacity ${videoLoopFadeRef.current.duration}ms ease-in-out`,
          }}
          src={layer.src}
        />
      </div>
    );
  }, [
    activeSlideSetId,
    currentBackgroundLayerRef,
    ensureBackgroundVideoLoop,
    handleVideoLoopFade,
    incomingBackgroundLayerRef,
    setIncomingBackgroundReady,
    slideshowVideoUrl,
    videoAudioEnabled,
    activeTransitionProfile,
  ]);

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
      {showAchievement && (
        <div style={{ position: 'fixed', top: 80, left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '20px 32px', borderRadius: theme.borderRadius, zIndex: 1001, fontSize: 14, fontWeight: 600, boxShadow: '0 12px 40px rgba(0,0,0,0.4)', border: '2px solid rgba(255,255,255,0.2)', animation: 'slideDown 0.5s ease-out' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ fontSize: 40 }}>{showAchievement.icon}</div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>🎉 Achievement Unlocked!</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{showAchievement.name}</div>
              <div style={{ fontSize: 12, opacity: 0.9, marginTop: 2 }}>{showAchievement.description}</div>
            </div>
          </div>
        </div>
      )}

      {/* Time Capsule Notification */}
      {showCapsuleNotification && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10001 }}>
          <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 48, maxWidth: 500, width: '90%', textAlign: 'center' }}>
            <div style={{ fontSize: 64, marginBottom: 16 }}>📬</div>
            <h2 style={{ fontSize: 28, fontWeight: 700, marginBottom: 16, margin: 0 }}>
              Time Capsule Opened!
            </h2>
            <p style={{ fontSize: 16, color: getTextOpacity(theme, 0.7), marginBottom: 32 }}>
              A message from your past self, {Math.floor((Date.now() - showCapsuleNotification.createdAt) / (1000 * 60 * 60 * 24))} days ago:
            </p>
            <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius, padding: 15, marginBottom: 32, fontSize: 16, lineHeight: 1.6, fontStyle: 'italic' }}>
              "{showCapsuleNotification.message}"
            </div>
            <button
              onClick={dismissCapsuleNotification}
              style={{ width: '100%', background: theme.accent, border: 'none', borderRadius: theme.borderRadius, padding: 15, color: getContrastColor(theme.accent), cursor: 'pointer', fontSize: 16, fontWeight: 600 }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Smart Break Reminder Banner */}
      {pendingReminder && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0,
          zIndex: 10002,
          background: `linear-gradient(135deg, ${effectiveTheme.card}f5, ${effectiveTheme.card}ee)`,
          backdropFilter: 'blur(16px)',
          borderBottom: `2px solid ${effectiveTheme.accent}60`,
          padding: '14px 20px',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
          animation: 'slideDown 0.3s ease-out',
        }}>
          <span style={{ fontSize: 26, flexShrink: 0 }}>{pendingReminder.icon}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: effectiveTheme.text, marginBottom: 2 }}>
              {pendingReminder.label}
            </div>
            <div style={{ fontSize: 12, color: `${effectiveTheme.text}cc`, lineHeight: 1.4 }}>
              {pendingReminder.description}
            </div>
            {pendingReminder.tip && (
              <div style={{ fontSize: 11, color: effectiveTheme.accent, marginTop: 3, fontStyle: 'italic' }}>
                💡 {pendingReminder.tip}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            <button
              onClick={() => { resetReminder(pendingReminder.id); }}
              style={{
                background: effectiveTheme.accent,
                border: 'none',
                borderRadius: effectiveTheme.borderRadius,
                padding: '7px 12px',
                color: '#fff',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}
            >
              ✓ Done
            </button>
            <button
              onClick={dismissReminder}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                borderRadius: effectiveTheme.borderRadius,
                padding: '7px 10px',
                color: `${effectiveTheme.text}99`,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 500,
              }}
            >
              Later
            </button>
          </div>
        </div>
      )}

      {/* Celebration Screen */}
      <CelebrationOverlay theme={theme} timer={timer} timerVisualization={timerVisualization} />

      {showShareModal && <ShareLinkModal theme={theme} shareLink={shareLink} onClose={() => setShowShareModal(false)} />}
      {library.showDeleteModal && <DeleteTimerModal theme={theme} timerName={library.timerToDelete?.name} onClose={() => library.setShowDeleteModal(false)} onConfirm={library.executeDelete} />}
      {showCreateRoomModal && <CreateRoomModal theme={theme} onClose={() => { setShowCreateRoomModal(false); setPrefillTemplateId(null); }} onCreateRoom={handleCreateRoom} savedTimers={saved} prefillTemplateId={prefillTemplateId} />}
      {showFeedbackModal && <FeedbackModal theme={theme} onClose={() => setShowFeedbackModal(false)} />}
      {showInfoModal && <InfoModal theme={theme} onClose={() => setShowInfoModal(false)} />}
      {showWorldClocks && <WorldClocks theme={theme} onClose={() => setShowWorldClocks(false)} weatherEffect={weatherEffect} weatherConfig={weatherConfig} />}

      {/* Create Scene Modal */}
      <CreateSceneModal theme={theme} open={library.showCreateSceneModal} onClose={() => library.setShowCreateSceneModal(false)} />

      {/* Color Picker Modal */}
      {showColorPicker && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2000,
            padding: 20
          }}
          onClick={() => {
            setShowColorPicker(false);
            setEditingTheme(null);
          }}
        >
          <div
            style={{
              background: theme.card,
              borderRadius: theme.borderRadius,
              padding: '24px 20px',
              maxWidth: 500,
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ margin: 0, marginBottom: 20, fontSize: 18, fontWeight: 700 }}>
              {editingTheme ? '✏️ Edit Theme' : '🎨 Create Custom Theme'}
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Theme Name */}
              <div>
                <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500, color: theme.text, opacity: 0.8 }}>
                  Theme Name
                </label>
                <input
                  type="text"
                  value={newThemeName}
                  onChange={(e) => setNewThemeName(e.target.value)}
                  placeholder="Enter theme name..."
                  style={{
                    width: '100%',
                    background: 'rgba(255,255,255,0.05)',
                    border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                    borderRadius: theme.borderRadius,
                    padding: 12,
                    color: theme.text,
                    fontSize: 14
                  }}
                />
              </div>

              {/* Color Pickers */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: 12, fontWeight: 500, color: theme.text }}>
                    Background
                  </label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="color"
                      value={newThemeBg}
                      onChange={(e) => setNewThemeBg(e.target.value)}
                      style={{
                        width: 100,
                        height: 40,
                        border: 'none',
                        borderRadius: theme.borderRadius,
                        cursor: 'pointer'
                      }}
                    />
                    <input
                      type="text"
                      value={newThemeBg}
                      onChange={(e) => setNewThemeBg(e.target.value)}
                      style={{
                        flex: 1,
                        background: 'rgba(255,255,255,0.05)',
                        border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                        borderRadius: theme.borderRadius,
                        padding: '6px 8px',
                        color: theme.text,
                        fontSize: 12,
                        fontFamily: 'monospace'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: 12, fontWeight: 500, color: theme.text }}>
                    Card
                  </label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="color"
                      value={newThemeCard}
                      onChange={(e) => setNewThemeCard(e.target.value)}
                      style={{
                        width: 100,
                        height: 40,
                        border: 'none',
                        borderRadius: theme.borderRadius,
                        cursor: 'pointer'
                      }}
                    />
                    <input
                      type="text"
                      value={newThemeCard}
                      onChange={(e) => setNewThemeCard(e.target.value)}
                      style={{
                        flex: 1,
                        background: 'rgba(255,255,255,0.05)',
                        border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                        borderRadius: theme.borderRadius,
                        padding: '6px 8px',
                        color: theme.text,
                        fontSize: 12,
                        fontFamily: 'monospace'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: 12, fontWeight: 500, color: theme.text }}>
                    Accent
                  </label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="color"
                      value={newThemeAccent}
                      onChange={(e) => setNewThemeAccent(e.target.value)}
                      style={{
                        width: 50,
                        height: 32,
                        border: 'none',
                        borderRadius: theme.borderRadius,
                        cursor: 'pointer'
                      }}
                    />
                    <input
                      type="text"
                      value={newThemeAccent}
                      onChange={(e) => setNewThemeAccent(e.target.value)}
                      style={{
                        flex: 1,
                        background: 'rgba(255,255,255,0.05)',
                        border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                        borderRadius: theme.borderRadius,
                        padding: '6px 8px',
                        color: theme.text,
                        fontSize: 12,
                        fontFamily: 'monospace'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: 12, fontWeight: 500, color: theme.text }}>
                    Text
                  </label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="color"
                      value={newThemeText}
                      onChange={(e) => setNewThemeText(e.target.value)}
                      style={{
                        width: 100,
                        height: 40,
                        border: 'none',
                        borderRadius: theme.borderRadius,
                        cursor: 'pointer'
                      }}
                    />
                    <input
                      type="text"
                      value={newThemeText}
                      onChange={(e) => setNewThemeText(e.target.value)}
                      style={{
                        flex: 1,
                        background: 'rgba(255,255,255,0.05)',
                        border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                        borderRadius: theme.borderRadius,
                        padding: '6px 8px',
                        color: theme.text,
                        fontSize: 12,
                        fontFamily: 'monospace'
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Preview */}
              <div>
                <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 600, color: theme.text }}>
                  Preview
                </label>
                <div
                  style={{
                    background: newThemeBg,
                    border: `2px solid ${newThemeAccent}`,
                    borderRadius: theme.borderRadius,
                    padding: 16,
                    minHeight: 60,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <div
                    style={{
                      background: newThemeCard,
                      color: newThemeText,
                      padding: '8px 16px',
                      borderRadius: theme.borderRadius,
                      fontSize: 14,
                      fontWeight: 600
                    }}
                  >
                    Sample Text
                  </div>
                </div>
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', flexDirection: window.innerWidth < 400 ? 'column' : 'row', gap: 10, marginTop: 8 }}>
                <button
                  onClick={() => {
                    setShowColorPicker(false);
                    setEditingTheme(null);
                  }}
                  style={{
                    flex: 1,
                    background: 'rgba(255,255,255,0.1)',
                    border: 'none',
                    borderRadius: theme.borderRadius,
                    padding: '14px',
                    color: theme.text,
                    cursor: 'pointer',
                    fontSize: 14,
                    fontWeight: 600
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={saveCustomTheme}
                  disabled={!newThemeName.trim()}
                  style={{
                    flex: 1,
                    background: newThemeName.trim() ? newThemeAccent : 'rgba(255,255,255,0.1)',
                    border: 'none',
                    borderRadius: theme.borderRadius,
                    padding: '14px',
                    color: newThemeName.trim() ? getContrastColor(newThemeAccent) : theme.text,
                    cursor: newThemeName.trim() ? 'pointer' : 'not-allowed',
                    fontSize: 14,
                    fontWeight: 600,
                    opacity: newThemeName.trim() ? 1 : 0.5
                  }}
                >
                  {editingTheme ? 'Update Theme' : 'Save Theme'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clear Cache Confirmation Modal */}
      {showClearCacheModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2000,
            padding: 20
          }}
          onClick={() => setShowClearCacheModal(false)}
        >
          <div
            style={{
              background: theme.card,
              borderRadius: theme.borderRadius,
              padding: 32,
              width: '90%',
              maxWidth: 450,
              border: '1px solid rgba(255,255,255,0.1)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <div style={{ fontSize: 32 }}>⚠️</div>
              <h3 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: theme.text }}>
                Clear All Cache?
              </h3>
            </div>
            <p style={{ color: getTextOpacity(theme, 0.7), marginBottom: 24, lineHeight: 1.6 }}>
              This action will permanently delete all your data, including:
            </p>
            <ul style={{ color: getTextOpacity(theme, 0.6), marginBottom: 24, marginLeft: 20, lineHeight: 1.8 }}>
              <li>All saved timers</li>
              <li>Timer history</li>
              <li>Custom themes</li>
              <li>Achievements and statistics</li>
              <li>All settings</li>
            </ul>
            <p style={{ color: getTextOpacity(theme, 0.7), marginBottom: 24, fontWeight: 500 }}>
              The app will reset to its initial state. This action cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => setShowClearCacheModal(false)}
                style={{
                  flex: 1,
                  background: 'rgba(255,255,255,0.1)',
                  border: 'none',
                  borderRadius: theme.borderRadius,
                  padding: 14,
                  color: theme.text,
                  cursor: 'pointer',
                  fontSize: 14,
                  fontWeight: 600,
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.15)'}
                onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}
              >
                Cancel
              </button>
              <button
                onClick={clearAllCache}
                style={{
                  flex: 1,
                  background: '#ef4444',
                  border: 'none',
                  borderRadius: theme.borderRadius,
                  padding: 14,
                  color: getContrastColor('#ef4444'),
                  cursor: 'pointer',
                  fontSize: 14,
                  fontWeight: 600,
                  transition: 'all 0.2s',
                  boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)'
                }}
                onMouseEnter={(e) => e.target.style.transform = 'translateY(-1px)'}
                onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
              >
                Clear Everything
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Theme Confirmation Modal */}
      {showDeleteThemeModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2000,
            padding: 20
          }}
          onClick={() => setShowDeleteThemeModal(false)}
        >
          <div
            style={{
              background: theme.card,
              borderRadius: theme.borderRadius,
              padding: '24px',
              maxWidth: 400,
              width: '100%',
              boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ fontSize: 28 }}>🗑️</div>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Delete Theme?</h3>
            </div>
            <p style={{ color: getTextOpacity(theme, 0.7), marginBottom: 20, lineHeight: 1.5, fontSize: 14 }}>
              Are you sure you want to delete <strong style={{ color: theme.text }}>"{themeToDelete?.name}"</strong>? This action cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => {
                  setShowDeleteThemeModal(false);
                  setThemeToDelete(null);
                }}
                style={{
                  flex: 1,
                  background: 'rgba(255,255,255,0.1)',
                  border: 'none',
                  borderRadius: theme.borderRadius,
                  padding: '12px',
                  color: theme.text,
                  cursor: 'pointer',
                  fontSize: 14,
                  fontWeight: 600,
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.15)'}
                onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}
              >
                Cancel
              </button>
              <button
                onClick={() => deleteTheme(themeToDelete)}
                style={{
                  flex: 1,
                  background: '#ef4444',
                  border: 'none',
                  borderRadius: theme.borderRadius,
                  padding: '12px',
                  color: getContrastColor('#ef4444'),
                  cursor: 'pointer',
                  fontSize: 14,
                  fontWeight: 600,
                  transition: 'all 0.2s',
                  boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)'
                }}
                onMouseEnter={(e) => e.target.style.transform = 'translateY(-1px)'}
                onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
              >
                Delete Theme
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Container with Header and Content */}
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '0 12px', position: 'relative', zIndex: 2, opacity: normalizedThemeVisibility, transition: 'opacity 0.3s ease-in-out' }}>
        
        <Header
          theme={effectiveTheme}
          themeOpacity={themeOpacity}
          setThemeOpacity={setThemeOpacity}
          onShowInfo={() => setShowInfoModal(true)}
          onShowAchievements={() => {
            setActiveMainTab('rooms');
            setActiveFeatureTab('achievements');
          }}
          onShowFeedback={() => setShowFeedbackModal(true)}
          onShowWorldClocks={() => setShowWorldClocks(true)}
          onShowSettings={() => setShowSettings(!showSettings)}
          showSettings={showSettings}
          setShowSettings={setShowSettings}
          settingsView={settingsView}
          setSettingsView={setSettingsView}
          cleanMode={cleanMode}
          toggleCleanMode={toggleCleanMode}
          themes={themes}
          setTheme={setTheme}
          setEditingTheme={setEditingTheme}
          setShowColorPicker={setShowColorPicker}
          alarmVolume={alarmVolume}
          setAlarmVolume={setAlarmVolume}
          ambientVolume={ambientVolume}
          setAmbientVolume={setAmbientVolume}
          getTextOpacity={getTextOpacity}
          weatherEffect={weatherEffect}
          setWeatherEffect={setWeatherEffect}
          weatherEffectFavorites={weatherEffectFavorites}
          setWeatherEffectFavorites={setWeatherEffectFavorites}
          SCENES={SCENES}
          AMBIENT_SOUNDS={AMBIENT_SOUNDS}
          ambientSound={ambientSoundType}
          setAmbientSound={setAmbientSoundType}
          setEditingWeather={setEditingWeather}
          customMusicFiles={customMusicFiles}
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
          uploadCustomMusic={uploadCustomMusic}
          deleteCustomMusic={deleteCustomMusic}
          getCustomMusicUrl={getCustomMusicUrl}
          ensureCustomMusicUrl={ensureCustomMusicUrl}
          getSoundFile={getSoundFile}
          renameCustomMusic={renameCustomMusic}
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
          breakReminderSettings={breakReminderSettings}
          updateBreakReminderSettings={updateBreakReminderSettings}
          toggleBreakReminders={toggleBreakReminders}
          toggleBreakReminder={toggleBreakReminder}
          setBreakReminderInterval={setBreakReminderInterval}
          notificationsGranted={notificationsGranted}
          requestNotificationPermission={requestNotificationPermission}
          BREAK_REMINDERS={BREAK_REMINDERS}
          // Timer visualization props
          timerVisualization={timerVisualization}
          setTimerVisualization={setTimerVisualization}
          // Border radius props
          customBorderRadius={customBorderRadius}
          setCustomBorderRadius={setCustomBorderRadius}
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
                <FocusRoomsPanel
                  theme={theme}
                  currentRoom={currentRoom}
                  rooms={rooms}
                  roomsLoading={roomsLoading}
                  messages={messages}
                  showRoomSettings={showRoomSettings}
                  showRoomExpirationModal={showRoomExpirationModal}
                  calendarExportRoom={calendarExportRoom}
                  chatInputRef={chatInputRef}
                  handleJoinRoom={handleJoinRoom}
                  leaveRoom={leaveRoom}
                  deleteRoom={deleteRoom}
                  setShowRoomSettings={setShowRoomSettings}
                  setCalendarExportRoom={setCalendarExportRoom}
                  handleSaveRoomSettings={handleSaveRoomSettings}
                  sendMessage={sendMessage}
                  startRoomTimer={startRoomTimer}
                  handleExtendTimer={handleExtendTimer}
                  handleCloseRoom={handleCloseRoom}
                  handleExportToICS={handleExportToICS}
                  handleExportToGoogleCalendar={handleExportToGoogleCalendar}
                  handleShareRoomLink={handleShareRoomLink}
                  formatTime={formatTime}
                  getParticipantCount={getParticipantCount}
                  isRoomFull={isRoomFull}
                  setShowCreateRoomModal={setShowCreateRoomModal}
                  activeBackground={activeBackground}
                  timerVisualization={timerVisualization}
                  sequence={sequence}
                  mode={mode}
                  currentStep={currentStep}
                  customMusicFiles={customMusicFiles}
                  AMBIENT_SOUNDS={AMBIENT_SOUNDS}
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
                    onCreateRoutineRoom={(workout) => {
                      // Set up room creation with workout template
                      setShowTemplateSelector(true);
                      // You can add logic here to pre-populate with fitness template
                      window.dispatchEvent(new CustomEvent('app-toast', {
                        detail: {
                          message: 'Create a Focus Room and select "Fitness Class" template!',
                          type: 'info',
                          ttl: 5000
                        }
                      }));
                    }}
                    onCreateRoomWithTemplate={(workout) => {
                      // Open the Create Room Modal with the workout template prefilled
                      setPrefillTemplateId(workout.id);
                      setShowCreateRoomModal(true);
                    }}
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
                  ACHIEVEMENTS={achievementDefinitions}
                  achievements={achievements}
                  getSmartSuggestions={getSmartSuggestions}
                  dailyChallenge={dailyChallenge}
                  timeCapsules={timeCapsules}
                  showCapsuleInput={showCapsuleInput}
                  capsuleMessage={capsuleMessage}
                  history={history}
                  setShowCapsuleInput={setShowCapsuleInput}
                  setCapsuleMessage={setCapsuleMessage}
                  createTimeCapsule={createTimeCapsule}
                  exportData={exportData}
                  importData={importData}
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
        {showTemplateSelector && (
          <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1001,
            padding: 20,
            overflowY: 'auto'
          }}>
            <div style={{
              background: theme.bg,
              borderRadius: theme.borderRadius,
              width: '100%',
              maxWidth: 1200,
              maxHeight: '90vh',
              overflowY: 'auto',
              position: 'relative'
            }}>
              <button
                onClick={() => setShowTemplateSelector(false)}
                style={{
                  position: 'sticky',
                  top: 20,
                  right: 20,
                  float: 'right',
                  background: 'rgba(255,255,255,0.1)',
                  border: 'none',
                  borderRadius: theme.borderRadius,
                  padding: 8,
                  color: getTextOpacity(theme, 0.6),
                  cursor: 'pointer',
                  fontSize: 20,
                  zIndex: 10
                }}
              >
                ✕
              </button>

              <Suspense fallback={<LazyLoadingFallback theme={theme} />}>
                <RoomTemplateSelector
                  theme={theme}
                  onSelectTemplate={handleSelectTemplate}
                  onSkip={() => setShowTemplateSelector(false)}
                />
              </Suspense>

              {selectedTemplate && (
                <div style={{ padding: 20, borderTop: `1px solid rgba(255,255,255,0.1)`, textAlign: 'center', background: theme.card }}>
                  <button
                    onClick={handleCreateRoomFromTemplate}
                    style={{
                      background: theme.accent,
                      color: '#000',
                      border: 'none',
                      borderRadius: theme.borderRadius,
                      padding: '12px 24px',
                      cursor: 'pointer',
                      fontSize: 14,
                      fontWeight: 600,
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => e.target.style.transform = 'scale(1.05)'}
                    onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
                  >
                    Create Room from {selectedTemplate.name}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

      {/* Weather Customization Modal */}
      {editingWeather && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          backdropFilter: 'blur(5px)'
        }} onClick={() => setEditingWeather(null)}>
          <div style={{
            background: theme.card,
            borderRadius: theme.borderRadius,
            padding: 24,
            width: '90%',
            maxWidth: 400,
            border: '1px solid rgba(255,255,255,0.1)',
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: theme.text }}>
                Customize {getWeatherEffectLabel(editingWeather)}
              </h3>
              <button
                onClick={() => setEditingWeather(null)}
                style={{ background: 'none', border: 'none', color: theme.text, cursor: 'pointer', opacity: 0.7 }}
              >
                <X size={24} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500, color: theme.text, opacity: 0.8 }}>
                  Color
                </label>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <input
                    type="color"
                    value={weatherConfig[editingWeather]?.color || '#ffffff'}
                    onChange={(e) => setWeatherConfig(prev => ({
                      ...prev,
                      [editingWeather]: { ...prev[editingWeather], color: e.target.value }
                    }))}
                    style={{
                      width: 50,
                      height: 50,
                      padding: 0,
                      border: 'none',
                      borderRadius: theme.borderRadius,
                      cursor: 'pointer',
                      background: 'none'
                    }}
                  />
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', padding: '0 12px', background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius, color: theme.text, fontSize: 14 }}>
                    {weatherConfig[editingWeather]?.color || '#ffffff'}
                  </div>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500, color: theme.text, opacity: 0.8 }}>
                  Opacity ({Math.round((weatherConfig[editingWeather]?.opacity ?? 1) * 100)}%)
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={weatherConfig[editingWeather]?.opacity ?? 1}
                  onChange={(e) => setWeatherConfig(prev => ({
                    ...prev,
                    [editingWeather]: { ...prev[editingWeather], opacity: parseFloat(e.target.value) }
                  }))}
                  style={{
                    width: '100%',
                    accentColor: theme.accent
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500, color: theme.text, opacity: 0.8 }}>
                  Velocity ({Math.round((weatherConfig[editingWeather]?.velocity ?? 1) * 100)}%)
                </label>
                <input
                  type="range"
                  min="0.1"
                  max="3"
                  step="0.1"
                  value={weatherConfig[editingWeather]?.velocity ?? 1}
                  onChange={(e) => setWeatherConfig(prev => ({
                    ...prev,
                    [editingWeather]: { ...prev[editingWeather], velocity: parseFloat(e.target.value) }
                  }))}
                  style={{
                    width: '100%',
                    accentColor: theme.accent
                  }}
                />
                <div style={{ fontSize: 12, color: theme.text, opacity: 0.6, marginTop: 4 }}>
                  Slow ← | → Fast
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                <button
                  onClick={() => setEditingWeather(null)}
                  style={{
                    background: theme.accent,
                    color: '#000',
                    border: 'none',
                    borderRadius: theme.borderRadius,
                    padding: '12px 24px',
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      </ToastProvider>
      </ModalProvider>
    </div>
  );
}