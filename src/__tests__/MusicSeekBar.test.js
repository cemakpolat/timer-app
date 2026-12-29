import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import MusicSeekBar from '../components/header/MusicSeekBar';

const theme = { accent: '#3b82f6' };

const renderSeekBar = (props = {}) => {
  const seekMusicToPercent = vi.fn();
  render(
    <MusicSeekBar
      theme={theme}
      musicCurrentTime={30}
      musicDuration={100}
      hasKnownMusicDuration
      musicProgressWidth="30%"
      seekMusicToPercent={seekMusicToPercent}
      {...props}
    />
  );
  return { slider: screen.getByRole('slider', { name: 'Music position' }), seekMusicToPercent };
};

describe('MusicSeekBar', () => {
  it('seeks with arrow, page, Home and End keys', () => {
    const { slider, seekMusicToPercent } = renderSeekBar();
    expect(slider).toHaveValue(30);

    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(seekMusicToPercent).toHaveBeenLastCalledWith(expect.closeTo(0.35));
    fireEvent.keyDown(slider, { key: 'PageDown' });
    expect(seekMusicToPercent).toHaveBeenLastCalledWith(expect.closeTo(0.2));
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(seekMusicToPercent).toHaveBeenLastCalledWith(0);
    fireEvent.keyDown(slider, { key: 'End' });
    expect(seekMusicToPercent).toHaveBeenLastCalledWith(0.99);
  });

  it('is not focusable or operable while the duration is unknown', () => {
    const { slider, seekMusicToPercent } = renderSeekBar({ hasKnownMusicDuration: false });
    expect(slider).toHaveAttribute('tabindex', '-1');
    expect(slider).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(seekMusicToPercent).not.toHaveBeenCalled();
  });
});
