import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Info, Award, Lightbulb, Settings, Globe, Volume2, VolumeX, Eye, EyeOff, Play, Pause, X, Repeat2, Shuffle, SkipBack, SkipForward, Square } from 'lucide-react';
import BackgroundImagesPanel from './panels/BackgroundImagesPanel';
import SettingsMenu from './header/SettingsMenu';
import SettingsMainMenu from './header/SettingsMainMenu';
import DataSettingsView from './header/DataSettingsView';
import ThemesSettingsView from './header/ThemesSettingsView';
import WeatherSettingsView from './header/WeatherSettingsView';
import SoundSettingsView from './header/SoundSettingsView';
import BreakRemindersSettingsView from './header/BreakRemindersSettingsView';
import TimerVisualizationSettingsView from './header/TimerVisualizationSettingsView';
import { HeaderIconButton } from './header/headerShared';
import MusicLibraryDialog from './header/MusicLibraryDialog';
import SupportModal from './header/SupportModal';
import OpacityModal from './header/OpacityModal';
import BorderRadiusModal from './header/BorderRadiusModal';
import { buildMusicPlaylist, CUSTOM_MUSIC_SOURCE, BUILTIN_MUSIC_SOURCE, getNextPlaylistEntry, getPlaylistEntry, getPreviousPlaylistEntry, LIBRARY_MUSIC_SOURCE } from '../utils/musicPlaylist';

const Header = ({
  theme,
  themeOpacity,
  setThemeOpacity,
  onShowInfo,
  onShowAchievements,
  onShowFeedback,
  onShowSettings,
  onShowWorldClocks,
  showSettings,
  setShowSettings,
  settingsView,
  setSettingsView,
  cleanMode,
  toggleCleanMode,
  themes,
  setTheme,
  setEditingTheme,
  setShowColorPicker,
  alarmVolume,
  setAlarmVolume,
  ambientVolume,
  setAmbientVolume,
  getTextOpacity,
  weatherEffect,
  setWeatherEffect,
  weatherEffectFavorites,
  setWeatherEffectFavorites,
  SCENES,
  AMBIENT_SOUNDS,
  ambientSound,
  setAmbientSound,
  setEditingWeather,
  customMusicFiles,
  musicSelections,
  musicSources,
  musicSourceStatuses,
  availableMusicAssets,
  addRemoteMusicSource,
  addLocalMusicSource,
  deleteMusicSource,
  refreshMusicLibrary,
  addMusicSelection,
  removeMusicSelection,
  reorderMusicSelection,
  resolveMusicSelectionUrl,
  releaseMusicSelectionUrl,
  getMusicSelectionStatus,
  supportsLocalMusicFolders,
  uploadCustomMusic,
  deleteCustomMusic,
  getCustomMusicUrl,
  ensureCustomMusicUrl,
  getSoundFile,
  renameCustomMusic,
  startAmbient,
  stopAmbient,
  ambientAudioRef,
  // Background images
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
  // Slide sets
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
  // Video background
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
  videoLoopFade,
  setVideoLoopFade,
  videoAudioEnabled,
  setVideoAudioEnabled,
  // Break reminders
  breakReminderSettings,
  updateBreakReminderSettings,
  toggleBreakReminders,
  toggleBreakReminder,
  setBreakReminderInterval,
  notificationsGranted,
  requestNotificationPermission,
  BREAK_REMINDERS,
  // Timer visualization
  timerVisualization,
  setTimerVisualization,
  // Border radius
  customBorderRadius,
  setCustomBorderRadius

}) => {
  const [selectedMusicId, setSelectedMusicId] = useState(null);
  const [showOpacityModal, setShowOpacityModal] = useState(false);
  const [showBorderRadiusModal, setShowBorderRadiusModal] = useState(false);
  const [showMusicLibraryModal, setShowMusicLibraryModal] = useState(false);
  const [isHeaderMusicPlaying, setIsHeaderMusicPlaying] = useState(false);
  const [headerMusicRepeatMode, setHeaderMusicRepeatMode] = useState('sequential'); // sequential, random, repeat-one
  const [musicCurrentTime, setMusicCurrentTime] = useState(0);
  const [musicDuration, setMusicDuration] = useState(0);
  const [isFooterVolumeVisible, setIsFooterVolumeVisible] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const audioRef = useRef(null);
  const currentPlayingIdRef = useRef(null); // Track currently playing ID for auto-advance
  const currentPlayingEntryRef = useRef(null);
  const musicUpdateIntervalRef = useRef(null); // Timer for updating music progress

  const resolveAudioDuration = useCallback((audioElement) => {
    if (!audioElement) {
      return 0;
    }

    if (Number.isFinite(audioElement.duration) && audioElement.duration > 0) {
      return audioElement.duration;
    }

    if (audioElement.seekable && audioElement.seekable.length > 0) {
      const seekableEnd = audioElement.seekable.end(audioElement.seekable.length - 1);
      if (Number.isFinite(seekableEnd) && seekableEnd > 0) {
        return seekableEnd;
      }
    }

    return 0;
  }, []);

  const getRepeatModeMeta = useCallback((mode) => {
    if (mode === 'random') {
      return { icon: <Shuffle size={16} />, label: 'Shuffle', title: 'Mode: Shuffle' };
    }

    if (mode === 'repeat-one') {
      return { icon: <Repeat2 size={16} />, label: 'Repeat one', title: 'Mode: Repeat one' };
    }

    return { icon: <Repeat2 size={16} />, label: 'Next track', title: 'Mode: Next track' };
  }, []);

  const syncMusicProgress = useCallback(() => {
    const currentEntry = currentPlayingEntryRef.current;
    if (!currentEntry) {
      setMusicCurrentTime(0);
      setMusicDuration(0);
      return;
    }

    if (currentEntry.type === CUSTOM_MUSIC_SOURCE || currentEntry.type === LIBRARY_MUSIC_SOURCE) {
      const customAudio = audioRef.current;
      if (customAudio && customAudio.src) {
        const nextCurrentTime = Number.isFinite(customAudio.currentTime) ? customAudio.currentTime : 0;
        const nextDuration = resolveAudioDuration(customAudio);
        setMusicCurrentTime(nextCurrentTime);
        setMusicDuration(nextDuration);
      } else {
        setMusicCurrentTime(0);
        setMusicDuration(0);
      }
      return;
    }

    if (currentEntry.type === BUILTIN_MUSIC_SOURCE) {
      const ambientAudio = ambientAudioRef?.current;
      if (ambientAudio && ambientAudio.src) {
        const nextCurrentTime = Number.isFinite(ambientAudio.currentTime) ? ambientAudio.currentTime : 0;
        const nextDuration = resolveAudioDuration(ambientAudio);
        setMusicCurrentTime(nextCurrentTime);
        setMusicDuration(nextDuration);
      } else {
        setMusicCurrentTime(0);
        setMusicDuration(0);
      }
      return;
    }

    setMusicCurrentTime(0);
    setMusicDuration(0);
  }, [ambientAudioRef, resolveAudioDuration]);

  const seekMusicToPercent = useCallback((percent) => {
    const clampedPercent = Math.min(1, Math.max(0, percent));

    if (audioRef.current && audioRef.current.src && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
      audioRef.current.currentTime = clampedPercent * audioRef.current.duration;
      syncMusicProgress();
      return;
    }

    if (ambientAudioRef?.current && ambientAudioRef.current.src && Number.isFinite(ambientAudioRef.current.duration) && ambientAudioRef.current.duration > 0) {
      ambientAudioRef.current.currentTime = clampedPercent * ambientAudioRef.current.duration;
      syncMusicProgress();
    }
  }, [ambientAudioRef, syncMusicProgress]);

  const getLibrarySelectionByAmbientValue = useCallback((ambientValue) => {
    if (!ambientValue || !ambientValue.startsWith('library_')) {
      return null;
    }

    const selectionId = ambientValue.replace('library_', '');
    return musicSelections.find((selection) => selection.selectionId === selectionId) || null;
  }, [musicSelections]);

  const getAmbientTrackLabel = useCallback((ambientValue) => {
    if (!ambientValue || ambientValue === 'None') {
      return '';
    }

    if (ambientValue.startsWith('custom_')) {
      return customMusicFiles.find((file) => file.id === ambientValue.replace('custom_', ''))?.name || 'Custom Track';
    }

    if (ambientValue.startsWith('library_')) {
      return getLibrarySelectionByAmbientValue(ambientValue)?.name || 'Library Track';
    }

    return ambientValue;
  }, [customMusicFiles, getLibrarySelectionByAmbientValue]);

  const getMusicPlaylist = useCallback(() => buildMusicPlaylist(AMBIENT_SOUNDS, customMusicFiles, musicSelections), [AMBIENT_SOUNDS, customMusicFiles, musicSelections]);

  const releaseCurrentLibraryEntry = useCallback(() => {
    const currentEntry = currentPlayingEntryRef.current;
    if (currentEntry?.type === LIBRARY_MUSIC_SOURCE && currentEntry.selectionId) {
      releaseMusicSelectionUrl(currentEntry.selectionId);
    }

    currentPlayingEntryRef.current = null;
  }, [releaseMusicSelectionUrl]);

  const playMusicEntry = useCallback(async (entry, options = {}) => {
    if (!entry) {
      return false;
    }

    const startTime = options.startTime ?? 0;
    const currentEntry = currentPlayingEntryRef.current;

    // Synchronously pause and zero BOTH audio elements before any await so that
    // the syncMusicProgress interval cannot read a stale position during the
    // async URL-fetch gap and overwrite the 0 we set below.
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (ambientAudioRef?.current) {
      ambientAudioRef.current.pause();
      ambientAudioRef.current.currentTime = 0;
    }
    setMusicCurrentTime(0);
    setMusicDuration(0);

    if (currentEntry?.type === LIBRARY_MUSIC_SOURCE && currentEntry.selectionId !== entry.selectionId) {
      releaseMusicSelectionUrl(currentEntry.selectionId);
    }

    if (entry.type === CUSTOM_MUSIC_SOURCE) {
      stopAmbient();
      if (ambientAudioRef?.current) {
        ambientAudioRef.current.pause();
        ambientAudioRef.current.currentTime = 0;
      }

      const url = await ensureCustomMusicUrl(entry.id) || getCustomMusicUrl(entry.id);
      if (!url || !audioRef.current) {
        return false;
      }

      try {
        audioRef.current.pause();
        audioRef.current.src = url;
        audioRef.current.volume = ambientVolume ?? 0.3;
        audioRef.current.currentTime = startTime;
        await audioRef.current.play();
      } catch (error) {
        console.error('Play error:', error);
        return false;
      }

      currentPlayingIdRef.current = entry.id;
      currentPlayingEntryRef.current = entry;
      setSelectedMusicId(entry.id);
      setAmbientSound(entry.ambientValue);
      setIsHeaderMusicPlaying(true);
      return true;
    }

    if (entry.type === LIBRARY_MUSIC_SOURCE) {
      stopAmbient();
      if (ambientAudioRef?.current) {
        ambientAudioRef.current.pause();
        ambientAudioRef.current.currentTime = 0;
      }

      if (!audioRef.current) {
        return false;
      }

      try {
        if (currentEntry?.selectionId !== entry.selectionId) {
          const url = await resolveMusicSelectionUrl(entry.selectionId);
          if (!url) {
            return false;
          }
          audioRef.current.pause();
          audioRef.current.src = url;
        }

        audioRef.current.volume = ambientVolume ?? 0.3;
        audioRef.current.currentTime = startTime;
        await audioRef.current.play();
      } catch (error) {
        console.error('Play error:', error);
        return false;
      }

      currentPlayingIdRef.current = entry.id;
      currentPlayingEntryRef.current = entry;
      setSelectedMusicId(null);
      setAmbientSound(entry.ambientValue);
      setIsHeaderMusicPlaying(true);
      return true;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.src = '';
    }

    releaseCurrentLibraryEntry();

    const soundFile = getSoundFile(entry.ambientValue);
    if (!soundFile) {
      return false;
    }

    stopAmbient();
    setAmbientSound(entry.ambientValue);
    startAmbient(soundFile, { loop: false });
    currentPlayingIdRef.current = null;
    currentPlayingEntryRef.current = entry;
    setIsHeaderMusicPlaying(true);
    return true;
  }, [ambientAudioRef, ambientVolume, ensureCustomMusicUrl, getCustomMusicUrl, getSoundFile, releaseCurrentLibraryEntry, releaseMusicSelectionUrl, resolveMusicSelectionUrl, setAmbientSound, startAmbient, stopAmbient]);

  const pauseCurrentPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }

    if (ambientAudioRef?.current) {
      ambientAudioRef.current.pause();
    }

    setIsHeaderMusicPlaying(false);
  }, [ambientAudioRef]);

  const clearCurrentPlaybackSelection = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.src = '';
    }
    if (ambientAudioRef?.current) {
      ambientAudioRef.current.pause();
      ambientAudioRef.current.currentTime = 0;
    }

    releaseCurrentLibraryEntry();
    currentPlayingIdRef.current = null;
    currentPlayingEntryRef.current = null;
    setIsHeaderMusicPlaying(false);
    setMusicCurrentTime(0);
    setMusicDuration(0);
    setAmbientSound('None');
    stopAmbient();
  }, [ambientAudioRef, releaseCurrentLibraryEntry, setAmbientSound, stopAmbient]);

  const stopCurrentPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (ambientAudioRef?.current) {
      ambientAudioRef.current.pause();
      ambientAudioRef.current.currentTime = 0;
    }

    setIsHeaderMusicPlaying(false);
    setMusicCurrentTime(0);
    stopAmbient();
  }, [ambientAudioRef, stopAmbient]);

  const resumeCurrentEntryIfPossible = useCallback(async (entry) => {
    const currentEntry = currentPlayingEntryRef.current;
    if (!currentEntry || !entry || currentEntry.id !== entry.id || currentEntry.type !== entry.type) {
      return false;
    }

    if (entry.type === CUSTOM_MUSIC_SOURCE || entry.type === LIBRARY_MUSIC_SOURCE) {
      if (!audioRef.current?.src) {
        return false;
      }

      try {
        audioRef.current.volume = ambientVolume ?? 0.3;
        await audioRef.current.play();
        setIsHeaderMusicPlaying(true);
        return true;
      } catch (error) {
        console.error('Resume error:', error);
        return false;
      }
    }

    if (entry.type === BUILTIN_MUSIC_SOURCE) {
      if (!ambientAudioRef?.current?.src) {
        return false;
      }

      try {
        await ambientAudioRef.current.play();
        setIsHeaderMusicPlaying(true);
        return true;
      } catch (error) {
        console.error('Resume error:', error);
        return false;
      }
    }

    return false;
  }, [ambientAudioRef, ambientVolume]);

  const resumeSelectedAmbient = useCallback(async (ambientValue) => {
    if (!ambientValue || ambientValue === 'None') {
      return false;
    }

    const playlist = getMusicPlaylist();
    const entry = getPlaylistEntry(playlist, ambientValue);
    if (!entry) {
      return false;
    }

    const didResume = await resumeCurrentEntryIfPossible(entry);
    if (didResume) {
      return true;
    }

    return playMusicEntry(entry, {
      startTime: 0,
    });
  }, [getMusicPlaylist, playMusicEntry, resumeCurrentEntryIfPossible]);

  // Handle song end - auto-advance based on repeat mode
  const handleSongEnd = useCallback(async () => {
    const playlist = getMusicPlaylist();
    const currentEntry = getPlaylistEntry(playlist, ambientSound);

    if (headerMusicRepeatMode === 'repeat-one') {
      const didRestart = await playMusicEntry(currentEntry || playlist[0]);
      if (!didRestart) {
        setIsHeaderMusicPlaying(false);
      }
      return;
    }

    if (playlist.length === 0) {
      setIsHeaderMusicPlaying(false);
      return;
    }

    const nextEntry = getNextPlaylistEntry(
      playlist,
      currentEntry?.ambientValue || ambientSound,
      headerMusicRepeatMode,
    );

    const didPlay = await playMusicEntry(nextEntry);
    if (!didPlay) {
      setIsHeaderMusicPlaying(false);
    }
  }, [ambientSound, getMusicPlaylist, headerMusicRepeatMode, playMusicEntry]);

  const hasKnownMusicDuration = Number.isFinite(musicDuration) && musicDuration > 0;
  const musicProgressPercent = hasKnownMusicDuration
    ? Math.min(100, Math.max(0, (musicCurrentTime / musicDuration) * 100))
    : 0;
  const musicProgressWidth = musicProgressPercent > 0 ? `${Math.max(musicProgressPercent, 1)}%` : '0%';
  const showIndeterminateMusicProgress = isHeaderMusicPlaying && !hasKnownMusicDuration && musicCurrentTime > 0.5;
  const indeterminateProgressLeft = musicCurrentTime < 0.15
    ? '0%'
    : `${(Math.max(0, musicCurrentTime) * 18) % 78}%`;
  const repeatModeMeta = getRepeatModeMeta(headerMusicRepeatMode);

  const formatMusicTime = useCallback((value, options = {}) => {
    const allowUnknown = options.allowUnknown || false;
    if (!Number.isFinite(value) || value < 0) {
      return allowUnknown ? '--:--' : '0:00';
    }

    const mins = Math.floor(value / 60);
    const secs = String(Math.floor(value % 60)).padStart(2, '0');
    return `${mins}:${secs}`;
  }, []);

  const selectAndPlayAmbientValue = useCallback(async (ambientValue) => {
    if (!ambientValue || ambientValue === 'None') {
      clearCurrentPlaybackSelection();
      return false;
    }

    const playlist = getMusicPlaylist();
    const entry = getPlaylistEntry(playlist, ambientValue);
    if (!entry) {
      return false;
    }

    return playMusicEntry(entry, { startTime: 0 });
  }, [clearCurrentPlaybackSelection, getMusicPlaylist, playMusicEntry]);

  // Attach onEnded handler to ambientAudioRef for built-in sounds
  useEffect(() => {
    const audioElement = ambientAudioRef?.current;
    if (audioElement) {
      audioElement.onended = handleSongEnd;
      console.log('[SETUP] Attached onended handler to ambientAudioRef');
      return () => {
        if (audioElement) {
          audioElement.onended = null;
        }
      };
    }
  }, [handleSongEnd, ambientAudioRef]);

  // Keep progress in sync while a track is selected, even if paused.
  useEffect(() => {
    if (!ambientSound || ambientSound === 'None') {
      if (musicUpdateIntervalRef.current) {
        clearInterval(musicUpdateIntervalRef.current);
        musicUpdateIntervalRef.current = null;
      }
      syncMusicProgress();
      return;
    }

    syncMusicProgress();
    musicUpdateIntervalRef.current = setInterval(syncMusicProgress, 400);

    return () => {
      if (musicUpdateIntervalRef.current) {
        clearInterval(musicUpdateIntervalRef.current);
        musicUpdateIntervalRef.current = null;
      }
    };
  }, [ambientSound, syncMusicProgress]);

  // Dispatch music state to footer via custom event whenever state changes
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('music-player-state', {
      detail: {
        isPlaying: isHeaderMusicPlaying,
        repeatMode: headerMusicRepeatMode,
        currentLabel: getAmbientTrackLabel(ambientSound),
        currentTime: musicCurrentTime,
        duration: musicDuration,
      }
    }));
  }, [ambientSound, getAmbientTrackLabel, headerMusicRepeatMode, isHeaderMusicPlaying, musicCurrentTime, musicDuration]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = ambientVolume ?? 0.3;
    }
  }, [ambientVolume]);

  useEffect(() => () => {
    releaseCurrentLibraryEntry();
  }, [releaseCurrentLibraryEntry]);

  // Skip to next song in the combined playlist
  const skipToNextSong = useCallback(async () => {
    const playlist = getMusicPlaylist();
    if (playlist.length === 0) {
      console.log('[SKIP] No sounds available');
      return;
    }

    const nextEntry = getNextPlaylistEntry(playlist, ambientSound);
    const didPlay = await playMusicEntry(nextEntry, { startTime: 0 });

    if (!didPlay) {
      console.log('[SKIP NEXT] Failed to play next entry');
    }
  }, [ambientSound, getMusicPlaylist, playMusicEntry]);

  // Skip to previous song in the combined playlist
  const skipToPreviousSong = useCallback(async () => {
    const playlist = getMusicPlaylist();
    if (playlist.length === 0) {
      console.log('[SKIP] No sounds available');
      return;
    }

    const previousEntry = getPreviousPlaylistEntry(playlist, ambientSound);
    const didPlay = await playMusicEntry(previousEntry, { startTime: 0 });

    if (!didPlay) {
      console.log('[SKIP PREV] Failed to play previous entry');
    }
  }, [ambientSound, getMusicPlaylist, playMusicEntry]);

  // Register global music player controls so MusicPlayerFooter can call them
  useEffect(() => {
    const playPause = async () => {
      if (isHeaderMusicPlaying) {
        pauseCurrentPlayback();
        return;
      }

      await resumeSelectedAmbient(ambientSound);
    };

    window.__musicPlayerControls = {
      playPause,
      stop: stopCurrentPlayback,
      skipNext: skipToNextSong,
      skipPrev: skipToPreviousSong,
      setRepeatMode: setHeaderMusicRepeatMode,
      seekToPercent: seekMusicToPercent,
    };

    return () => {
      window.__musicPlayerControls = null;
    };
  }, [
    ambientAudioRef,
    ambientSound,
    getMusicPlaylist,
    isHeaderMusicPlaying,
    pauseCurrentPlayback,
    resumeSelectedAmbient,
    seekMusicToPercent,
    setHeaderMusicRepeatMode,
    skipToNextSong,
    skipToPreviousSong,
    stopCurrentPlayback,
  ]);

  const player = {
    selectedMusicId,
    setSelectedMusicId,
    selectAndPlayAmbientValue,
    isHeaderMusicPlaying,
    pauseCurrentPlayback,
    resumeSelectedAmbient,
    stopCurrentPlayback,
    clearCurrentPlaybackSelection,
    skipToNextSong,
    skipToPreviousSong,
    headerMusicRepeatMode,
    setHeaderMusicRepeatMode,
    repeatModeMeta,
    musicCurrentTime,
    musicDuration,
    hasKnownMusicDuration,
    musicProgressWidth,
    showIndeterminateMusicProgress,
    indeterminateProgressLeft,
    seekMusicToPercent,
  };

  return (
    <>
    {showMusicLibraryModal && (
      <MusicLibraryDialog
        theme={theme}
        getTextOpacity={getTextOpacity}
        onClose={() => setShowMusicLibraryModal(false)}
        ambientSound={ambientSound}
        clearCurrentPlaybackSelection={clearCurrentPlaybackSelection}
        customMusicFiles={customMusicFiles}
        musicSelections={musicSelections}
        musicSources={musicSources}
        musicSourceStatuses={musicSourceStatuses}
        availableMusicAssets={availableMusicAssets}
        uploadCustomMusic={uploadCustomMusic}
        addRemoteMusicSource={addRemoteMusicSource}
        addLocalMusicSource={addLocalMusicSource}
        deleteMusicSource={deleteMusicSource}
        refreshMusicLibrary={refreshMusicLibrary}
        addMusicSelection={addMusicSelection}
        removeMusicSelection={removeMusicSelection}
        reorderMusicSelection={reorderMusicSelection}
        getMusicSelectionStatus={getMusicSelectionStatus}
        supportsLocalMusicFolders={supportsLocalMusicFolders}
      />
    )}
    <SupportModal
      isOpen={showSupportModal}
      onClose={() => setShowSupportModal(false)}
      theme={theme}
      getTextOpacity={getTextOpacity}
    />
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '20px 0 16px',
      position: 'relative',
      background: 'transparent',
      zIndex: 100
    }}>
      {/* App Name */}
      <h1 style={{
        margin: 0,
        fontSize: 24,
        fontWeight: 600,
        color: theme.text,
        fontFamily: "'Courier New', 'Courier', monospace",
        letterSpacing: '0.05em'
      }}>
        Focus & Fit
      </h1>

      {/* Icon Buttons */}
      <div style={{ display: 'flex', gap: 0, alignItems: 'center' }}>

        {/* Clean Mode Toggle — always visible */}
        <button
          onClick={toggleCleanMode}
          style={{
            border: 'none',
            borderRadius: theme.borderRadius,
            padding: 10,
            background: cleanMode ? `${theme.accent}30` : 'transparent',
            color: cleanMode ? theme.accent : getTextOpacity(theme, 0.5),
            cursor: 'pointer',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          title={cleanMode ? 'Exit Clean Mode' : 'Clean Mode (hide UI)'}
        >
          {cleanMode ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>

        <button
          onClick={() => setShowSupportModal(true)}
          style={{
            border: 'none',
            borderRadius: theme.borderRadius,
            padding: 10,
            background: 'transparent',
            color: '#f59e0b',
            cursor: 'pointer',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 17,
            lineHeight: 1,
          }}
          onMouseEnter={(e) => {
            e.target.style.background = 'rgba(245,158,11,0.18)';
            e.target.style.transform = 'scale(1.05)';
          }}
          onMouseLeave={(e) => {
            e.target.style.background = 'transparent';
            e.target.style.transform = 'scale(1)';
          }}
          title="Support developers"
          aria-label="Support developers"
        >
          <span role="img" aria-hidden="true">🍺</span>
        </button>

        {/* All other icons hidden in clean mode */}
        {!cleanMode && (<>
        <HeaderIconButton theme={theme} onClick={onShowInfo} title="App Features">
          <Info size={18} />
        </HeaderIconButton>

        <HeaderIconButton theme={theme} onClick={onShowAchievements} title="Achievements">
          <Award size={18} />
        </HeaderIconButton>

        <HeaderIconButton theme={theme} onClick={onShowFeedback} title="Send Feedback">
          <Lightbulb size={18} />
        </HeaderIconButton>

        <HeaderIconButton theme={theme} onClick={onShowWorldClocks} title="World Clocks">
          <Globe size={18} />
        </HeaderIconButton>

        <div style={{ position: 'relative' }}>
          <HeaderIconButton theme={theme} onClick={onShowSettings} title="Settings">
            <Settings size={18} />
          </HeaderIconButton>

          {/* Settings Dropdown */}
          {showSettings && (
            <SettingsMenu
              theme={theme}
              settingsView={settingsView}
              setShowSettings={setShowSettings}
              setSettingsView={setSettingsView}
            >
              {settingsView === 'main' && (
                <SettingsMainMenu
                  theme={theme}
                  setSettingsView={setSettingsView}
                  alarmVolume={alarmVolume}
                  breakReminderSettings={breakReminderSettings}
                />
              )}

              {settingsView === 'data' && (
                <DataSettingsView theme={theme} getTextOpacity={getTextOpacity} setSettingsView={setSettingsView} />
              )}

              {settingsView === 'themes' && (
                <ThemesSettingsView
                  theme={theme}
                  themes={themes}
                  setTheme={setTheme}
                  getTextOpacity={getTextOpacity}
                  onShowSettings={onShowSettings}
                  setSettingsView={setSettingsView}
                  setEditingTheme={setEditingTheme}
                  setShowColorPicker={setShowColorPicker}
                  customBorderRadius={customBorderRadius}
                  onOpenOpacityModal={() => setShowOpacityModal(true)}
                  onOpenBorderRadiusModal={() => setShowBorderRadiusModal(true)}
                />
              )}

              {settingsView === 'weather' && (
                <WeatherSettingsView
                  theme={theme}
                  getTextOpacity={getTextOpacity}
                  setSettingsView={setSettingsView}
                  weatherEffect={weatherEffect}
                  setWeatherEffect={setWeatherEffect}
                  weatherEffectFavorites={weatherEffectFavorites}
                  setWeatherEffectFavorites={setWeatherEffectFavorites}
                  setEditingWeather={setEditingWeather}
                />
              )}

              {settingsView === 'sound' && (
                <SoundSettingsView
                  theme={theme}
                  getTextOpacity={getTextOpacity}
                  setSettingsView={setSettingsView}
                  alarmVolume={alarmVolume}
                  setAlarmVolume={setAlarmVolume}
                  AMBIENT_SOUNDS={AMBIENT_SOUNDS}
                  ambientSound={ambientSound}
                  setAmbientSound={setAmbientSound}
                  customMusicFiles={customMusicFiles}
                  musicSelections={musicSelections}
                  getMusicSelectionStatus={getMusicSelectionStatus}
                  deleteCustomMusic={deleteCustomMusic}
                  renameCustomMusic={renameCustomMusic}
                  getCustomMusicUrl={getCustomMusicUrl}
                  onOpenMusicLibrary={() => setShowMusicLibraryModal(true)}
                  player={player}
                />
              )}

              {/* Background Images Settings */}
              {settingsView === 'backgroundImages' && (
                <BackgroundImagesPanel
                  theme={theme}
                  getTextOpacity={getTextOpacity}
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
                  onBack={() => setSettingsView('main')}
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
                  refreshRemoteBackgroundVideos={refreshRemoteBackgroundVideos}
                  videoLoopFade={videoLoopFade}
                  setVideoLoopFade={setVideoLoopFade}
                  videoAudioEnabled={videoAudioEnabled}
                  setVideoAudioEnabled={setVideoAudioEnabled}
                />
              )}

              {settingsView === 'breakReminders' && (
                <BreakRemindersSettingsView
                  theme={theme}
                  getTextOpacity={getTextOpacity}
                  setSettingsView={setSettingsView}
                  breakReminderSettings={breakReminderSettings}
                  updateBreakReminderSettings={updateBreakReminderSettings}
                  toggleBreakReminders={toggleBreakReminders}
                  toggleBreakReminder={toggleBreakReminder}
                  setBreakReminderInterval={setBreakReminderInterval}
                  notificationsGranted={notificationsGranted}
                  requestNotificationPermission={requestNotificationPermission}
                  BREAK_REMINDERS={BREAK_REMINDERS}
                />
              )}

              {settingsView === 'timerVisualization' && (
                <TimerVisualizationSettingsView
                  theme={theme}
                  getTextOpacity={getTextOpacity}
                  setSettingsView={setSettingsView}
                  timerVisualization={timerVisualization}
                  setTimerVisualization={setTimerVisualization}
                />
              )}
            </SettingsMenu>
          )}
        </div>
        </>)}
      </div>

      {/* Opacity Modal */}
      {showOpacityModal && (
        <OpacityModal
          theme={theme}
          getTextOpacity={getTextOpacity}
          themeOpacity={themeOpacity}
          setThemeOpacity={setThemeOpacity}
          onClose={() => setShowOpacityModal(false)}
        />
      )}

      {/* Border Radius Modal */}
      {showBorderRadiusModal && (
        <BorderRadiusModal
          theme={theme}
          getTextOpacity={getTextOpacity}
          customBorderRadius={customBorderRadius}
          setCustomBorderRadius={setCustomBorderRadius}
          onClose={() => setShowBorderRadiusModal(false)}
        />
      )}
    </div>

    <audio
      ref={audioRef}
      data-testid="header-audio-player"
      onEnded={handleSongEnd}
      preload="auto"
      playsInline
      style={{ display: 'none' }}
    />

    {/* Music Mini-Player — floating bar at bottom while a track remains selected */}
    {ambientSound && ambientSound !== 'None' && (
      <div style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: 52,
        background: `${theme.card}ee`,
        backdropFilter: 'blur(12px)',
        borderTop: `1px solid rgba(255,255,255,0.1)`,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '0 20px',
        zIndex: 9999,
      }}>
        {/* Track name */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: theme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {getAmbientTrackLabel(ambientSound)}
          </div>
          <div style={{ fontSize: 10, color: `${theme.text}80`, marginTop: 1 }}>
            {formatMusicTime(musicCurrentTime)} / {formatMusicTime(musicDuration, { allowUnknown: true })}
          </div>
        </div>

        {/* Progress bar */}
        <div
          style={{ width: 80, height: 4, background: 'rgba(255,255,255,0.15)', borderRadius: 2, cursor: hasKnownMusicDuration ? 'pointer' : 'default', flexShrink: 0, position: 'relative', overflow: 'hidden' }}
          onClick={(e) => {
            if (!hasKnownMusicDuration) {
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const percent = (e.clientX - rect.left) / rect.width;
            seekMusicToPercent(percent);
          }}
        >
          {hasKnownMusicDuration ? (
            <div style={{ height: '100%', width: musicProgressWidth, background: theme.accent, borderRadius: 2, transition: 'width 0.2s ease-out' }} />
          ) : showIndeterminateMusicProgress ? (
            <div style={{ position: 'absolute', top: 0, left: indeterminateProgressLeft, height: '100%', width: '22%', background: `${theme.accent}cc`, transition: 'left 0.35s linear' }} />
          ) : null}
        </div>

        {/* Previous */}
        <button
          onClick={skipToPreviousSong}
          title="Previous song"
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: 'none',
            borderRadius: '50%',
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: theme.text,
            flexShrink: 0,
          }}
        >
          <SkipBack size={14} />
        </button>

        {/* Play/Pause */}
        <button
          onClick={async () => {
            if (isHeaderMusicPlaying) {
              pauseCurrentPlayback();
            } else {
              await resumeSelectedAmbient(ambientSound);
            }
          }}
          style={{
            background: isHeaderMusicPlaying ? theme.accent : 'rgba(255,255,255,0.1)',
            border: 'none',
            borderRadius: '50%',
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: isHeaderMusicPlaying ? '#fff' : theme.text,
            flexShrink: 0,
          }}
        >
          {isHeaderMusicPlaying ? <Pause size={14} /> : <Play size={14} />}
        </button>

        {/* Next */}
        <button
          onClick={skipToNextSong}
          title="Next song"
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: 'none',
            borderRadius: '50%',
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: theme.text,
            flexShrink: 0,
          }}
        >
          <SkipForward size={14} />
        </button>

        <div
          onMouseEnter={() => setIsFooterVolumeVisible(true)}
          onMouseLeave={() => setIsFooterVolumeVisible(false)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: isFooterVolumeVisible ? 8 : 0,
            flexShrink: 0,
            padding: isFooterVolumeVisible ? '0 8px' : 0,
            borderRadius: 999,
            background: isFooterVolumeVisible ? 'rgba(255,255,255,0.08)' : 'transparent',
            transition: 'all 0.2s ease',
            overflow: 'hidden',
            minWidth: isFooterVolumeVisible ? 166 : 34,
            justifyContent: 'flex-end',
          }}
          title="Music volume"
        >
          <button
            type="button"
            aria-label="Toggle music volume controls"
            onFocus={() => setIsFooterVolumeVisible(true)}
            onBlur={() => setIsFooterVolumeVisible(false)}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: 'none',
              borderRadius: '50%',
              width: 34,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: theme.text,
              flexShrink: 0,
            }}
          >
            {(ambientVolume ?? 0.3) > 0 ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>

          {isFooterVolumeVisible && (
            <>
              <input
                aria-label="Music volume"
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={ambientVolume ?? 0.3}
                onChange={(event) => setAmbientVolume(parseFloat(event.target.value))}
                style={{
                  width: 84,
                  accentColor: theme.accent,
                  cursor: 'pointer',
                }}
              />
              <div style={{
                minWidth: 38,
                textAlign: 'right',
                fontSize: 11,
                fontWeight: 700,
                color: theme.text,
                opacity: 0.88,
              }}>
                {Math.round((ambientVolume ?? 0.3) * 100)}%
              </div>
            </>
          )}
        </div>

        {/* Stop */}
        <button
          onClick={stopCurrentPlayback}
          title="Stop music"
          style={{
            background: 'rgba(239,68,68,0.15)',
            border: 'none',
            borderRadius: '50%',
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: '#ef4444',
            flexShrink: 0,
          }}
        >
          <Square size={14} fill="currentColor" />
        </button>

        <button
          onClick={clearCurrentPlaybackSelection}
          title="Close player"
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: 'none',
            borderRadius: '50%',
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: `${theme.text}80`,
            flexShrink: 0,
          }}
        >
          <X size={14} />
        </button>

        {/* Repeat mode */}
        <button
          onClick={() => {
            const modes = ['sequential', 'random', 'repeat-one'];
            const next = modes[(modes.indexOf(headerMusicRepeatMode) + 1) % modes.length];
            setHeaderMusicRepeatMode(next);
          }}
          title={repeatModeMeta.title}
          style={{
            background: headerMusicRepeatMode !== 'sequential' ? `${theme.accent}30` : 'rgba(255,255,255,0.06)',
            border: 'none',
            borderRadius: '50%',
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: headerMusicRepeatMode !== 'sequential' ? theme.accent : `${theme.text}80`,
            flexShrink: 0,
          }}
        >
          {headerMusicRepeatMode === 'random' ? <Shuffle size={14} /> : <Repeat2 size={14} />}
        </button>
      </div>
    )}
    </>
  );
};

export default Header;