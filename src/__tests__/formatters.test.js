import { describe, expect, it } from 'vitest';
import { formatDuration, formatMusicTime, formatTime } from '../utils/formatters';

describe('formatters', () => {
  it('formatTime shows MM:SS below an hour and HH:MM:SS from an hour', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(59 * 60 + 5)).toBe('59:05');
    expect(formatTime(3600 + 61)).toBe('01:01:01');
  });

  it('formatDuration takes seconds', () => {
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(300)).toBe('5m');
    expect(formatDuration(150)).toBe('2m 30s');
  });

  it('formatMusicTime renders M:SS and guards invalid values', () => {
    expect(formatMusicTime(125.9)).toBe('2:05');
    expect(formatMusicTime(NaN)).toBe('0:00');
    expect(formatMusicTime(-1, { allowUnknown: true })).toBe('--:--');
  });
});
