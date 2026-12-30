import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, Repeat2, Shuffle, SkipBack, SkipForward, Square, Volume2, VolumeX, X } from 'lucide-react';
import { getNextRepeatMode } from './headerShared';
import { formatMusicTime } from '../../utils/formatters';
import MusicSeekBar from './MusicSeekBar';
import useElementHeightVar from '../../hooks/useElementHeightVar';
import '../../styles/ff-media.css';

// Floating bar at the bottom of the screen once a track has been played this session and while it
// remains selected. Always mounted (renders nothing otherwise) so the volume hover state survives
// track changes. Above the phone bottom navigation it docks as a slim strip that expands on demand.
const MusicMiniPlayer = ({ theme, ambientSound, ambientVolume, setAmbientVolume, player }) => {
  const [isFooterVolumeVisible, setIsFooterVolumeVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const {
    getAmbientTrackLabel,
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
  } = player;

  const isVisible = Boolean(ambientSound && ambientSound !== 'None' && hasPlaybackSession);
  const playerRef = useElementHeightVar('--ff-mini-player-height', isVisible);

  if (!isVisible) {
    return null;
  }

  const volume = ambientVolume ?? 0.3;
  const iconProps = { size: 16, strokeWidth: 1.75, 'aria-hidden': true };

  return (
    <section ref={playerRef} aria-label="Music player" className={`ff-mini-player${isExpanded ? ' is-expanded' : ''}`}>
      <div className="ff-mini-player__track">
        <div className="ff-mini-player__title">
          {getAmbientTrackLabel(ambientSound)}
        </div>
        <div className="ff-mini-player__time">
          {formatMusicTime(musicCurrentTime)} / {formatMusicTime(musicDuration, { allowUnknown: true })}
        </div>
      </div>

      <div className="ff-mini-player__seek">
        <MusicSeekBar
          theme={theme}
          musicCurrentTime={musicCurrentTime}
          musicDuration={musicDuration}
          hasKnownMusicDuration={hasKnownMusicDuration}
          musicProgressWidth={musicProgressWidth}
          showIndeterminateMusicProgress={showIndeterminateMusicProgress}
          indeterminateProgressLeft={indeterminateProgressLeft}
          seekMusicToPercent={seekMusicToPercent}
          trackBackground="var(--ff-surface-3)"
          style={{ width: '100%' }}
        />
      </div>

      <div className="ff-mini-player__controls">
        <button type="button" className="ff-icon-btn ff-icon-btn--sm ff-mini-player__secondary" onClick={skipToPreviousSong} title="Previous song" aria-label="Previous song">
          <SkipBack {...iconProps} />
        </button>

        <button
          type="button"
          className="ff-icon-btn ff-icon-btn--filled ff-mini-player__play"
          aria-label={isHeaderMusicPlaying ? 'Pause music' : 'Play music'}
          onClick={async () => {
            if (isHeaderMusicPlaying) {
              pauseCurrentPlayback();
            } else {
              await resumeSelectedAmbient(ambientSound);
            }
          }}
        >
          {isHeaderMusicPlaying ? <Pause {...iconProps} /> : <Play {...iconProps} />}
        </button>

        <button type="button" className="ff-icon-btn ff-icon-btn--sm" onClick={skipToNextSong} title="Next song" aria-label="Next song">
          <SkipForward {...iconProps} />
        </button>

        <div
          role="group"
          aria-label="Music volume controls"
          className={`ff-mini-player__volume ff-mini-player__secondary${isFooterVolumeVisible ? ' is-open' : ''}`}
          onMouseEnter={() => setIsFooterVolumeVisible(true)}
          onMouseLeave={() => setIsFooterVolumeVisible(false)}
          onFocus={() => setIsFooterVolumeVisible(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setIsFooterVolumeVisible(false);
            }
          }}
          title="Music volume"
        >
          <button
            type="button"
            className="ff-icon-btn ff-icon-btn--sm"
            aria-label="Toggle music volume controls"
            aria-expanded={isFooterVolumeVisible}
            onClick={() => setIsFooterVolumeVisible((visible) => !visible)}
          >
            {volume > 0 ? <Volume2 {...iconProps} /> : <VolumeX {...iconProps} />}
          </button>

          {isFooterVolumeVisible && (
            <>
              <input
                aria-label="Music volume"
                aria-valuetext={`${Math.round(volume * 100)}%`}
                className="ff-range ff-mini-player__range"
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={(event) => setAmbientVolume(parseFloat(event.target.value))}
              />
              <div aria-hidden="true" className="ff-mini-player__volume-value">
                {Math.round(volume * 100)}%
              </div>
            </>
          )}
        </div>

        <button type="button" className="ff-icon-btn ff-icon-btn--sm ff-icon-btn--danger ff-mini-player__secondary" onClick={stopCurrentPlayback} title="Stop music" aria-label="Stop music">
          <Square size={14} strokeWidth={1.75} fill="currentColor" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="ff-icon-btn ff-icon-btn--sm ff-mini-player__secondary"
          onClick={() => setHeaderMusicRepeatMode(getNextRepeatMode(headerMusicRepeatMode))}
          title={repeatModeMeta.title}
          aria-label={repeatModeMeta.title}
          aria-pressed={headerMusicRepeatMode !== 'sequential'}
        >
          {headerMusicRepeatMode === 'random' ? <Shuffle {...iconProps} /> : <Repeat2 {...iconProps} />}
        </button>

        <button
          type="button"
          className="ff-icon-btn ff-icon-btn--sm ff-mini-player__expand"
          onClick={() => setIsExpanded((expanded) => !expanded)}
          title={isExpanded ? 'Fewer music controls' : 'More music controls'}
          aria-label={isExpanded ? 'Fewer music controls' : 'More music controls'}
          aria-expanded={isExpanded}
        >
          {isExpanded ? <ChevronDown {...iconProps} /> : <ChevronUp {...iconProps} />}
        </button>

        <button type="button" className="ff-icon-btn ff-icon-btn--sm" onClick={clearCurrentPlaybackSelection} title="Close player" aria-label="Close player">
          <X {...iconProps} />
        </button>
      </div>
    </section>
  );
};

export default MusicMiniPlayer;
