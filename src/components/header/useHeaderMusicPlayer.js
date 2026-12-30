import { useCallback, useEffect, useRef, useState } from 'react';
import { buildMusicPlaylist, CUSTOM_MUSIC_SOURCE, BUILTIN_MUSIC_SOURCE, getNextPlaylistEntry, getPlaylistEntry, getPreviousPlaylistEntry, LIBRARY_MUSIC_SOURCE } from '../../utils/musicPlaylist';
import { getRepeatModeMeta, resolveAudioDuration } from './headerShared';

// Music playback shared by the sound settings view, the mini-player and the footer controls.
const useHeaderMusicPlayer = ({
  AMBIENT_SOUNDS,
  customMusicFiles,
  musicSelections,
  ambientSound,
  setAmbientSound,
  ambientVolume,
  ambientAudioRef,
  startAmbient,
  stopAmbient,
  getSoundFile,
  ensureCustomMusicUrl,
  getCustomMusicUrl,
  resolveMusicSelectionUrl,
  releaseMusicSelectionUrl,
}) => {
  const [selectedMusicId, setSelectedMusicId] = useState(null);
  const [isHeaderMusicPlaying, setIsHeaderMusicPlaying] = useState(false);
  // The selected track is persisted, so a selection alone doesn't mean the user played anything
  // this session; the mini-player only appears once playback has actually started.
  const [hasPlaybackSession, setHasPlaybackSession] = useState(false);
  const [headerMusicRepeatMode, setHeaderMusicRepeatMode] = useState('sequential'); // sequential, random, repeat-one
  const [musicCurrentTime, setMusicCurrentTime] = useState(0);
  const [musicDuration, setMusicDuration] = useState(0);
  const audioRef = useRef(null);
  const currentPlayingIdRef = useRef(null); // Track currently playing ID for auto-advance
  const currentPlayingEntryRef = useRef(null);
  const musicUpdateIntervalRef = useRef(null); // Timer for updating music progress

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
  }, [ambientAudioRef]);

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
    setHasPlaybackSession(false);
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
    if (isHeaderMusicPlaying) {
      setHasPlaybackSession(true);
    }
  }, [isHeaderMusicPlaying]);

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

  return {
    audioRef,
    handleSongEnd,
    getAmbientTrackLabel,
    selectedMusicId,
    setSelectedMusicId,
    selectAndPlayAmbientValue,
    isHeaderMusicPlaying,
    hasPlaybackSession,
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
};

export default useHeaderMusicPlayer;
