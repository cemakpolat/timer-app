import React, { useState } from 'react';
import { Pause, Play, Repeat2, Shuffle, SkipBack, SkipForward, Square, Volume2, VolumeX, X } from 'lucide-react';
import { getNextRepeatMode } from './headerShared';
import { formatMusicTime } from '../../utils/formatters';
import MusicSeekBar from './MusicSeekBar';
import { getContrastColor } from '../../utils/colorContrast';

// Floating bar at the bottom of the screen while a track remains selected.
// Always mounted (renders nothing without a track) so the volume hover state survives track changes.
const MusicMiniPlayer = ({ theme, ambientSound, ambientVolume, setAmbientVolume, player }) => {
  const [isFooterVolumeVisible, setIsFooterVolumeVisible] = useState(false);
  const {
    getAmbientTrackLabel,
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
  } = player;

  if (!ambientSound || ambientSound === 'None') {
    return null;
  }

  return (
    <section aria-label="Music player" style={{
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
      <MusicSeekBar
        theme={theme}
        musicCurrentTime={musicCurrentTime}
        musicDuration={musicDuration}
        hasKnownMusicDuration={hasKnownMusicDuration}
        musicProgressWidth={musicProgressWidth}
        showIndeterminateMusicProgress={showIndeterminateMusicProgress}
        indeterminateProgressLeft={indeterminateProgressLeft}
        seekMusicToPercent={seekMusicToPercent}
        trackBackground="rgba(255,255,255,0.15)"
        style={{ width: 80, flexShrink: 0 }}
      />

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
        type="button"
        aria-label={isHeaderMusicPlaying ? 'Pause music' : 'Play music'}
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
          color: isHeaderMusicPlaying ? getContrastColor(theme.accent) : theme.text,
          flexShrink: 0,
        }}
      >
        {isHeaderMusicPlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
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
        role="group"
        aria-label="Music volume controls"
        onMouseEnter={() => setIsFooterVolumeVisible(true)}
        onMouseLeave={() => setIsFooterVolumeVisible(false)}
        onFocus={() => setIsFooterVolumeVisible(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setIsFooterVolumeVisible(false);
          }
        }}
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
          aria-expanded={isFooterVolumeVisible}
          onClick={() => setIsFooterVolumeVisible((visible) => !visible)}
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
          {(ambientVolume ?? 0.3) > 0 ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
        </button>

        {isFooterVolumeVisible && (
          <>
            <input
              aria-label="Music volume"
              aria-valuetext={`${Math.round((ambientVolume ?? 0.3) * 100)}%`}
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
            <div aria-hidden="true" style={{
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
        onClick={() => setHeaderMusicRepeatMode(getNextRepeatMode(headerMusicRepeatMode))}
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
    </section>
  );
};

export default MusicMiniPlayer;
