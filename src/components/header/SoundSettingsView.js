import React, { useEffect, useRef } from 'react';
import { ChevronLeft, VolumeX, Volume2, Upload, Download, Pencil, Trash, Check, SkipBack, SkipForward, Play, Pause, X } from 'lucide-react';
import { useModal } from '../../context/ModalContext';
import { CUSTOM_MUSIC_SOURCE, LIBRARY_MUSIC_SOURCE } from '../../utils/musicPlaylist';
import { getNextRepeatMode, stripExtension, truncate } from './headerShared';
import { formatMusicTime } from '../../utils/formatters';
import { prefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import MusicSeekBar from './MusicSeekBar';
import { getContrastColor } from '../../utils/colorContrast';

const SoundSettingsView = ({
  theme,
  getTextOpacity,
  setSettingsView,
  alarmVolume,
  setAlarmVolume,
  AMBIENT_SOUNDS,
  ambientSound,
  setAmbientSound,
  customMusicFiles,
  musicSelections,
  getMusicSelectionStatus,
  deleteCustomMusic,
  renameCustomMusic,
  getCustomMusicUrl,
  onOpenMusicLibrary,
  player,
}) => {
  const {
    selectedMusicId,
    setSelectedMusicId,
    selectAndPlayAmbientValue,
    isHeaderMusicPlaying,
    pauseCurrentPlayback,
    resumeSelectedAmbient,
    stopCurrentPlayback,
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
  } = player;
  const modal = useModal();
  const soundListRef = useRef(null);
  const selectedSoundButtonRef = useRef(null);
  const lastScrolledAmbientSoundRef = useRef(ambientSound);

  // Scroll the selected sound into view when the selection changes (not when the panel opens).
  useEffect(() => {
    if (lastScrolledAmbientSoundRef.current === ambientSound) {
      return;
    }
    lastScrolledAmbientSoundRef.current = ambientSound;

    if (selectedSoundButtonRef.current && soundListRef.current) {
      selectedSoundButtonRef.current.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
    }
  }, [ambientSound]);

  const libraryMusicEntries = [
    ...musicSelections.map((selection) => {
      const selectionStatus = getMusicSelectionStatus(selection);
      return {
        key: selection.selectionId,
        ambientValue: `library_${selection.selectionId}`,
        name: selection.name,
        type: LIBRARY_MUSIC_SOURCE,
        status: selectionStatus,
        isReady: selectionStatus === 'ready',
        badgeLabel: selectionStatus === 'ready'
          ? (selection.sourceType === 'local-folder' ? 'Local' : 'Cloud')
          : 'Unavailable',
      };
    }),
    ...customMusicFiles.map((file) => ({
      key: `custom_${file.id}`,
      ambientValue: `custom_${file.id}`,
      name: file.name,
      type: CUSTOM_MUSIC_SOURCE,
      status: 'ready',
      isReady: true,
      badgeLabel: 'Stored',
      fileId: file.id,
    })),
  ];

  const onGlobalDelete = async (fileId) => {
    const id = fileId || selectedMusicId;
    if (!id) {
      modal.alert('Please select a custom music file first.', 'No Selection');
      return;
    }
    const file = customMusicFiles.find(f => f.id === id);
    if (!file) {
      modal.alert('Selected file not found.', 'Error');
      return;
    }
    const ok = await modal.confirm(`Delete "${file.name}"? This will remove it from your browser.`, 'Delete File');
    if (ok) {
      deleteCustomMusic(id);
      if (ambientSound === `custom_${id}`) setAmbientSound('None');
      if (selectedMusicId === id) setSelectedMusicId(null);
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: '✅ File deleted', type: 'success', ttl: 2000 } }));
    }
  };

  const onGlobalRename = async () => {
    if (!selectedMusicId) {
      modal.alert('Please select a custom music file first.', 'No Selection');
      return;
    }
    const file = customMusicFiles.find(f => f.id === selectedMusicId);
    if (!file) return modal.alert('Selected file not found.', 'Error');
    const newName = await modal.prompt('Enter new name (without extension):', stripExtension(file.name), 'Rename File');
    if (!newName) return; // cancelled
    const clean = newName.trim();
    if (!clean) return modal.alert('Name cannot be empty.', 'Invalid Name');
    if (customMusicFiles.some(f => f.name.toLowerCase() === clean.toLowerCase() && f.id !== selectedMusicId)) {
      return modal.alert('A file with this name already exists.', 'Duplicate Name');
    }
    // preserve extension
    const displayWithExt = clean + (file.ext || '');
    renameCustomMusic(selectedMusicId, displayWithExt);
    window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: '✅ File renamed', type: 'success', ttl: 2000 } }));
  };

  const onGlobalDownload = async () => {
    if (!selectedMusicId) {
      modal.alert('Please select a custom music file first.', 'No Selection');
      return;
    }
    const file = customMusicFiles.find(f => f.id === selectedMusicId);
    if (!file) return modal.alert('Selected file not found.', 'Error');
    const url = (typeof getCustomMusicUrl === 'function') ? getCustomMusicUrl(selectedMusicId) : null;
    if (!url) return modal.alert('File not available for download yet.', 'Unavailable');
    try {
      const a = document.createElement('a');
      a.href = url;
      const base = stripExtension(file.name);
      a.download = `${base}${file.ext || ''}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.warn('Download failed', err);
      modal.alert('Download failed.', 'Error');
    }
  };

  return (
    <>
      {/* Back Button */}
      <button
        onClick={() => setSettingsView('main')}
        style={{
          background: 'rgba(255,255,255,0.05)',
          border: 'none',
          borderRadius: theme.borderRadius,
          padding: '10px 12px',
          color: theme.text,
          cursor: 'pointer',
          fontSize: 13,
          fontWeight: 500,
          textAlign: 'left',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          transition: 'all 0.2s',
          marginBottom: 4
        }}
        onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}
        onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.05)'}
      >
        <ChevronLeft size={16} />
        <span>Back</span>
      </button>

      <div style={{ marginBottom: 12 }}>
        <label htmlFor="sound-settings-alarm-volume" style={{ fontSize: 11, color: getTextOpacity(theme, 0.5), display: 'block', marginBottom: 6 }}>Alarm Volume</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <VolumeX size={16} color={getTextOpacity(theme, 0.5)} aria-hidden="true" />
          <input
            id="sound-settings-alarm-volume"
            aria-describedby="sound-settings-alarm-volume-hint"
            aria-valuetext={`${Math.round((alarmVolume ?? 0.5) * 100)}%`}
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={alarmVolume ?? 0.5}
            onChange={(e) => setAlarmVolume(parseFloat(e.target.value))}
            style={{
              flex: 1,
              accentColor: theme.accent
            }}
          />
          <Volume2 size={16} color={getTextOpacity(theme, 0.5)} aria-hidden="true" />
        </div>
        <p id="sound-settings-alarm-volume-hint" style={{ fontSize: 11, color: getTextOpacity(theme, 0.4), marginTop: 6 }}>
          Adjust the volume of timer completion sounds
        </p>
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h3 id="sound-settings-sources-title" style={{ margin: 0, fontSize: 11, fontWeight: 400, color: getTextOpacity(theme, 0.5) }}>Music & Ambient Sources</h3>
          </div>
          {/* Global Action Buttons for Custom Music */}
          <div style={{ display: 'flex', gap: 0, alignItems: 'center' }}>
            <button
              type="button"
              onClick={onOpenMusicLibrary}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: theme.borderRadius, background: 'rgba(255,255,255,0.05)', color: theme.text, cursor: 'pointer', border: `1px solid ${getTextOpacity(theme, 0.2)}` }}
              title="Open music uploads"
              aria-label="Open music uploads"
            >
              <Upload size={14} />
            </button>

            <button
              onClick={(e) => { e.stopPropagation(); onGlobalDownload(); }}
              title="Download selected"
              style={{ background: 'none', border: 'none', color: getTextOpacity(theme, 0.7), cursor: selectedMusicId ? 'pointer' : 'not-allowed', padding: 6, borderRadius: theme.borderRadius, opacity: selectedMusicId ? 1 : 0.4 }}
              disabled={!selectedMusicId}
            >
              <Download size={14} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onGlobalRename(); }}
              title="Rename selected"
              style={{ background: 'none', border: 'none', color: getTextOpacity(theme, 0.7), cursor: selectedMusicId ? 'pointer' : 'not-allowed', padding: 6, borderRadius: theme.borderRadius, opacity: selectedMusicId ? 1 : 0.4 }}
              disabled={!selectedMusicId}
            >
              <Pencil size={14} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onGlobalDelete(); }}
              title="Delete selected"
              style={{ background: 'none', border: 'none', color: getTextOpacity(theme, 0.7), cursor: selectedMusicId ? 'pointer' : 'not-allowed', padding: 6, borderRadius: theme.borderRadius, opacity: selectedMusicId ? 1 : 0.4 }}
              disabled={!selectedMusicId}
            >
              <Trash size={14} />
            </button>
          </div>
        </div>

        <div role="group" aria-labelledby="sound-settings-sources-title" style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(1, 1fr)', 
          gap: 6,
          maxHeight: 260,
          overflowY: 'auto'
        }} ref={soundListRef}>
          <div style={{ fontSize: 10, fontWeight: 700, color: getTextOpacity(theme, 0.45), textTransform: 'uppercase', letterSpacing: '0.04em', padding: '2px 2px 0' }}>
            Built-in ambience
          </div>
          {/* Built-in ambient sounds */}
          {AMBIENT_SOUNDS.map(sound => (
            <button
              ref={ambientSound === sound.name ? selectedSoundButtonRef : null}
              key={sound.name}
              type="button"
              aria-pressed={ambientSound === sound.name}
              onClick={async () => {
                setSelectedMusicId(null);
                await selectAndPlayAmbientValue(sound.name);
              }}
              style={{
                background: ambientSound === sound.name ? theme.accent : 'rgba(255,255,255,0.05)',
                border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                borderRadius: theme.borderRadius,
                padding: '8px 12px',
                color: ambientSound === sound.name ? getContrastColor(theme.accent) : theme.text,
                cursor: 'pointer',
                fontSize: 12,
                textAlign: 'left',
                transition: 'all 0.2s'
              }}
            >
              {sound.name}
            </button>
          ))}
          <div style={{ fontSize: 10, fontWeight: 700, color: getTextOpacity(theme, 0.45), textTransform: 'uppercase', letterSpacing: '0.04em', padding: '8px 2px 0 2px' }}>
            Library music
          </div>
          {libraryMusicEntries.length === 0 && (
            <div style={{
              borderRadius: theme.borderRadius,
              padding: '10px 12px',
              fontSize: 11,
              color: getTextOpacity(theme, 0.45),
              background: 'rgba(255,255,255,0.04)',
            }}>
              No library tracks yet. Use Manage Library to upload music or build the library queue.
            </div>
          )}
          {libraryMusicEntries.map((entry) => {
            const isSelected = ambientSound === entry.ambientValue;
            const badgeBackground = isSelected ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.08)';
            const badgeColor = isSelected
              ? '#fff'
              : entry.isReady
                ? getTextOpacity(theme, 0.58)
                : '#fca5a5';

            return (
              <button
                ref={isSelected ? selectedSoundButtonRef : null}
                key={entry.key}
                type="button"
                aria-pressed={isSelected}
                title={entry.name}
                onClick={async () => {
                  if (!entry.isReady) {
                    return;
                  }

                  setSelectedMusicId(entry.type === CUSTOM_MUSIC_SOURCE ? entry.fileId : null);
                  await selectAndPlayAmbientValue(entry.ambientValue);
                }}
                disabled={!entry.isReady}
                style={{
                  background: isSelected ? theme.accent : 'rgba(255,255,255,0.05)',
                  border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                  borderRadius: theme.borderRadius,
                  padding: '8px 12px',
                  color: isSelected ? getContrastColor(theme.accent) : entry.isReady ? theme.text : getTextOpacity(theme, 0.4),
                  cursor: entry.isReady ? 'pointer' : 'not-allowed',
                  fontSize: 12,
                  textAlign: 'left',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  opacity: entry.isReady ? 1 : 0.65,
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  {isSelected && <Check size={12} color="#fff" />}
                  <span><span aria-hidden="true">🎵 </span>{truncate(entry.name, 24)}</span>
                </span>
                <span style={{
                  flexShrink: 0,
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '3px 6px',
                  borderRadius: 999,
                  background: badgeBackground,
                  color: badgeColor,
                  textTransform: 'uppercase',
                }}>
                  {entry.badgeLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Music Playback Controls */}
      {(customMusicFiles.length > 0 || musicSelections.length > 0 || AMBIENT_SOUNDS.filter(s => s.name !== 'None').length > 0) && (
        <div style={{ marginTop: 16, borderTop: `1px solid rgba(255,255,255,0.1)`, paddingTop: 12 }}>
          <h3 style={{ margin: 0, display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 8, color: theme.text }}><span aria-hidden="true">🎵 </span>Music Playback</h3>

          {/* Progress Bar */}
          <div style={{ marginBottom: 12 }}>
            <MusicSeekBar
              theme={theme}
              musicCurrentTime={musicCurrentTime}
              musicDuration={musicDuration}
              hasKnownMusicDuration={hasKnownMusicDuration}
              musicProgressWidth={musicProgressWidth}
              showIndeterminateMusicProgress={showIndeterminateMusicProgress}
              indeterminateProgressLeft={indeterminateProgressLeft}
              seekMusicToPercent={seekMusicToPercent}
              style={{ width: '100%' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 10, color: getTextOpacity(theme, 0.6) }}>
              <span>{formatMusicTime(musicCurrentTime)}</span>
              <span>{formatMusicTime(musicDuration, { allowUnknown: true })}</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 8 }}>
            <button
              type="button"
              onClick={skipToPreviousSong}
              disabled={false}
              title="Previous song"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 40,
                height: 40,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(255,255,255,0.05)',
                color: getTextOpacity(theme, 0.7),
                cursor: 'pointer',
                fontSize: 16,
                opacity: 1,
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.target.style.background = 'rgba(255,255,255,0.1)'; }}
              onMouseLeave={(e) => { e.target.style.background = 'rgba(255,255,255,0.05)'; }}
            >
              <SkipBack size={16} />
            </button>

            <button
              type="button"
              onClick={async () => {
                if (isHeaderMusicPlaying) {
                  pauseCurrentPlayback();
                  return;
                }

                await resumeSelectedAmbient(ambientSound);
              }}
              disabled={false}
              title={isHeaderMusicPlaying ? 'Pause music' : 'Play music'}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 40,
                height: 40,
                borderRadius: '50%',
                border: 'none',
                background: isHeaderMusicPlaying ? theme.accent : 'rgba(255,255,255,0.08)',
                color: isHeaderMusicPlaying ? getContrastColor(theme.accent) : theme.text,
                cursor: 'pointer',
                fontSize: 16,
                opacity: 1,
                transition: 'all 0.2s'
              }}
            >
              {isHeaderMusicPlaying ? <Pause size={16} /> : <Play size={16} />}
            </button>

            <button
              type="button"
              onClick={stopCurrentPlayback}
              title="Stop music"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 40,
                height: 40,
                borderRadius: '50%',
                border: 'none',
                background: !isHeaderMusicPlaying ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255,255,255,0.05)',
                color: !isHeaderMusicPlaying ? '#ef4444' : getTextOpacity(theme, 0.7),
                cursor: 'pointer',
                fontSize: 16,
                transition: 'all 0.2s'
              }}
            >
              <X size={16} />
            </button>

            <button
              type="button"
              onClick={() => setHeaderMusicRepeatMode(getNextRepeatMode(headerMusicRepeatMode))}
              disabled={false}
              title={repeatModeMeta.title}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 40,
                height: 40,
                borderRadius: '50%',
                border: 'none',
                background: headerMusicRepeatMode !== 'sequential' ? `${theme.accent}30` : 'rgba(255,255,255,0.05)',
                color: headerMusicRepeatMode !== 'sequential' ? theme.accent : getTextOpacity(theme, 0.7),
                cursor: 'pointer',
                fontSize: 16,
                opacity: 1,
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.target.style.background = headerMusicRepeatMode !== 'sequential' ? `${theme.accent}30` : 'rgba(255,255,255,0.1)'; }}
              onMouseLeave={(e) => { e.target.style.background = headerMusicRepeatMode !== 'sequential' ? `${theme.accent}30` : 'rgba(255,255,255,0.05)'; }}
            >
              {repeatModeMeta.icon}
            </button>

            <button
              type="button"
              onClick={skipToNextSong}
              disabled={false}
              title="Next song"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 40,
                height: 40,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(255,255,255,0.05)',
                color: getTextOpacity(theme, 0.7),
                cursor: 'pointer',
                fontSize: 16,
                opacity: 1,
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.target.style.background = 'rgba(255,255,255,0.1)'; }}
              onMouseLeave={(e) => { e.target.style.background = 'rgba(255,255,255,0.05)'; }}
            >
              <SkipForward size={16} />
            </button>
          </div>

          <div style={{
            textAlign: 'center',
            marginTop: 6,
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: '0.02em',
            color: headerMusicRepeatMode === 'sequential' ? getTextOpacity(theme, 0.55) : theme.accent,
          }}>
            Mode: {repeatModeMeta.label}
          </div>
        </div>
      )}
    </>
  );
};

export default SoundSettingsView;
