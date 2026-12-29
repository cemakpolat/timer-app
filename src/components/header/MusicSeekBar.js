import React from 'react';
import { formatMusicTime } from '../../utils/formatters';

const KEY_STEPS = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, PageUp: 0.1, PageDown: -0.1 };

// Clickable music progress bar exposed as a keyboard-operable slider.
export default function MusicSeekBar({
  theme,
  musicCurrentTime,
  musicDuration,
  hasKnownMusicDuration,
  musicProgressWidth,
  showIndeterminateMusicProgress,
  indeterminateProgressLeft,
  seekMusicToPercent,
  style,
  trackBackground = 'rgba(255,255,255,0.1)',
}) {
  const fraction = hasKnownMusicDuration && musicDuration > 0 ? musicCurrentTime / musicDuration : 0;

  const handleKeyDown = (event) => {
    if (!hasKnownMusicDuration) return;
    let next = null;
    if (event.key in KEY_STEPS) next = fraction + KEY_STEPS[event.key];
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = 0.99;
    if (next === null) return;
    event.preventDefault();
    seekMusicToPercent(Math.min(0.99, Math.max(0, next)));
  };

  return (
    <div
      role="slider"
      tabIndex={hasKnownMusicDuration ? 0 : -1}
      aria-label="Music position"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(fraction * 100)}
      aria-valuetext={`${formatMusicTime(musicCurrentTime)} of ${formatMusicTime(musicDuration, { allowUnknown: true })}`}
      aria-disabled={!hasKnownMusicDuration}
      style={{
        position: 'relative',
        height: 4,
        background: trackBackground,
        borderRadius: 2,
        overflow: 'hidden',
        cursor: hasKnownMusicDuration ? 'pointer' : 'default',
        ...style,
      }}
      onClick={(event) => {
        if (!hasKnownMusicDuration) return;
        const rect = event.currentTarget.getBoundingClientRect();
        seekMusicToPercent((event.clientX - rect.left) / rect.width);
      }}
      onKeyDown={handleKeyDown}
    >
      {hasKnownMusicDuration ? (
        <div style={{ height: '100%', width: musicProgressWidth, background: theme.accent, borderRadius: 2, transition: 'width 0.2s ease-out' }} />
      ) : showIndeterminateMusicProgress ? (
        <div style={{ position: 'absolute', top: 0, left: indeterminateProgressLeft, height: '100%', width: '22%', background: `${theme.accent}cc`, transition: 'left 0.35s linear' }} />
      ) : null}
    </div>
  );
}
