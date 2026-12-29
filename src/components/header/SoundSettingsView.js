import React, { useEffect, useRef } from 'react';
import { VolumeX, Volume2, Upload, Download, Pencil, Trash, Check, SkipBack, SkipForward, Play, Pause, X, Music } from 'lucide-react';
import { useModal } from '../../context/ModalContext';
import { CUSTOM_MUSIC_SOURCE, LIBRARY_MUSIC_SOURCE } from '../../utils/musicPlaylist';
import { SettingsBackButton, getNextRepeatMode, stripExtension, truncate } from './headerShared';
import { formatMusicTime } from '../../utils/formatters';
import { prefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import MusicSeekBar from './MusicSeekBar';
import { IconButton } from '../ui';
import '../../styles/ff-views.css';

const SoundSettingsView = ({
  theme,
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

  const hasSelection = Boolean(selectedMusicId);
  const showPlayback = customMusicFiles.length > 0 || musicSelections.length > 0 || AMBIENT_SOUNDS.filter(s => s.name !== 'None').length > 0;

  return (
    <div className="ff-view">
      <div className="ff-settings__header">
        <SettingsBackButton theme={theme} onBack={() => setSettingsView('main')} />
        <div className="ff-settings__title ff-settings__title--inline">Sound Settings</div>
      </div>

      <div className="ff-view__group">
        <label htmlFor="sound-settings-alarm-volume" className="ff-label">Alarm Volume</label>
        <div className="ff-view-volume">
          <VolumeX size={16} strokeWidth={1.75} aria-hidden="true" />
          <input
            id="sound-settings-alarm-volume"
            className="ff-range"
            aria-describedby="sound-settings-alarm-volume-hint"
            aria-valuetext={`${Math.round((alarmVolume ?? 0.5) * 100)}%`}
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={alarmVolume ?? 0.5}
            onChange={(e) => setAlarmVolume(parseFloat(e.target.value))}
          />
          <Volume2 size={16} strokeWidth={1.75} aria-hidden="true" />
        </div>
        <p id="sound-settings-alarm-volume-hint" className="ff-hint">
          Adjust the volume of timer completion sounds
        </p>
      </div>

      <div className="ff-view__group">
        <div className="ff-view__group-head">
          <h3 id="sound-settings-sources-title" className="ff-label">Music & Ambient Sources</h3>
          {/* Global Action Buttons for Custom Music */}
          <div className="ff-view__actions">
            <IconButton className="ff-icon-btn--sm ff-icon-btn--boxed" label="Open music uploads" onClick={onOpenMusicLibrary}>
              <Upload size={14} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
            <IconButton
              className="ff-icon-btn--sm"
              label="Download selected"
              onClick={(e) => { e.stopPropagation(); onGlobalDownload(); }}
              disabled={!hasSelection}
            >
              <Download size={14} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
            <IconButton
              className="ff-icon-btn--sm"
              label="Rename selected"
              onClick={(e) => { e.stopPropagation(); onGlobalRename(); }}
              disabled={!hasSelection}
            >
              <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
            <IconButton
              className="ff-icon-btn--sm"
              tone="danger"
              label="Delete selected"
              onClick={(e) => { e.stopPropagation(); onGlobalDelete(); }}
              disabled={!hasSelection}
            >
              <Trash size={14} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
          </div>
        </div>

        <div role="group" aria-labelledby="sound-settings-sources-title" className="ff-view__scroll ff-view__scroll--sm" ref={soundListRef}>
          <div className="ff-section__title">Built-in ambience</div>
          {/* Built-in ambient sounds */}
          {AMBIENT_SOUNDS.map(sound => {
            const isSelected = ambientSound === sound.name;
            return (
              <button
                ref={isSelected ? selectedSoundButtonRef : null}
                key={sound.name}
                type="button"
                className="ff-option ff-view-row"
                aria-pressed={isSelected}
                onClick={async () => {
                  setSelectedMusicId(null);
                  await selectAndPlayAmbientValue(sound.name);
                }}
              >
                <span className="ff-option__text"><span className="ff-option__title">{sound.name}</span></span>
                {isSelected && <Check size={16} strokeWidth={2} aria-hidden="true" className="ff-view-row__check" />}
              </button>
            );
          })}
          <div className="ff-section__title">Library music</div>
          {libraryMusicEntries.length === 0 && (
            <p className="ff-hint">
              No library tracks yet. Use Manage Library to upload music or build the library queue.
            </p>
          )}
          {libraryMusicEntries.map((entry) => {
            const isSelected = ambientSound === entry.ambientValue;

            return (
              <button
                ref={isSelected ? selectedSoundButtonRef : null}
                key={entry.key}
                type="button"
                className="ff-option ff-view-row"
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
              >
                <span className="ff-option__icon" aria-hidden="true">
                  {isSelected ? <Check size={16} strokeWidth={2} /> : <Music size={16} strokeWidth={1.75} />}
                </span>
                <span className="ff-option__text"><span className="ff-option__title">{truncate(entry.name, 24)}</span></span>
                <span className={`ff-badge${entry.isReady ? '' : ' ff-badge--danger'}`}>
                  {entry.badgeLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Music Playback Controls */}
      {showPlayback && (
        <div className="ff-view__group">
          <div className="ff-view__divider" role="presentation" />
          <h3 className="ff-label"><Music size={14} strokeWidth={1.75} aria-hidden="true" />Music Playback</h3>

          {/* Progress Bar */}
          <div>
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
            <div className="ff-view-player__time">
              <span>{formatMusicTime(musicCurrentTime)}</span>
              <span>{formatMusicTime(musicDuration, { allowUnknown: true })}</span>
            </div>
          </div>

          <div className="ff-view-player">
            <IconButton label="Previous song" onClick={skipToPreviousSong}>
              <SkipBack size={18} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>

            <IconButton
              label={isHeaderMusicPlaying ? 'Pause music' : 'Play music'}
              className={isHeaderMusicPlaying ? 'ff-icon-btn--filled' : 'ff-icon-btn--boxed'}
              onClick={async () => {
                if (isHeaderMusicPlaying) {
                  pauseCurrentPlayback();
                  return;
                }

                await resumeSelectedAmbient(ambientSound);
              }}
            >
              {isHeaderMusicPlaying ? <Pause size={18} strokeWidth={1.75} aria-hidden="true" /> : <Play size={18} strokeWidth={1.75} aria-hidden="true" />}
            </IconButton>

            <IconButton label="Stop music" tone={isHeaderMusicPlaying ? undefined : 'danger'} onClick={stopCurrentPlayback}>
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>

            <button
              type="button"
              className="ff-icon-btn"
              aria-pressed={headerMusicRepeatMode !== 'sequential'}
              aria-label={repeatModeMeta.title}
              title={repeatModeMeta.title}
              onClick={() => setHeaderMusicRepeatMode(getNextRepeatMode(headerMusicRepeatMode))}
            >
              {repeatModeMeta.icon}
            </button>

            <IconButton label="Next song" onClick={skipToNextSong}>
              <SkipForward size={18} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
          </div>

          <div className={`ff-view-player__mode${headerMusicRepeatMode === 'sequential' ? '' : ' is-active'}`}>
            Mode: {repeatModeMeta.label}
          </div>
        </div>
      )}
    </div>
  );
};

export default SoundSettingsView;
