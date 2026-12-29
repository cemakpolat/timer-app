import React from 'react';
import { ChevronLeft, Repeat2, Shuffle } from 'lucide-react';

export const MUSIC_REPEAT_MODES = ['sequential', 'random', 'repeat-one'];

export const getNextRepeatMode = (mode) => (
  MUSIC_REPEAT_MODES[(MUSIC_REPEAT_MODES.indexOf(mode) + 1) % MUSIC_REPEAT_MODES.length]
);

export const getRepeatModeMeta = (mode) => {
  if (mode === 'random') {
    return { icon: <Shuffle size={16} />, label: 'Shuffle', title: 'Mode: Shuffle' };
  }

  if (mode === 'repeat-one') {
    return { icon: <Repeat2 size={16} />, label: 'Repeat one', title: 'Mode: Repeat one' };
  }

  return { icon: <Repeat2 size={16} />, label: 'Next track', title: 'Mode: Next track' };
};

export const formatMusicTime = (value, options = {}) => {
  const allowUnknown = options.allowUnknown || false;
  if (!Number.isFinite(value) || value < 0) {
    return allowUnknown ? '--:--' : '0:00';
  }

  const mins = Math.floor(value / 60);
  const secs = String(Math.floor(value % 60)).padStart(2, '0');
  return `${mins}:${secs}`;
};

export const resolveAudioDuration = (audioElement) => {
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
};

export const truncate = (s, n = 28) => {
  if (!s) return '';
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};

export const stripExtension = (name) => {
  if (!name) return '';
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
};

export const dispatchToast = (detail) => {
  window.dispatchEvent(new CustomEvent('app-toast', { detail }));
};

const SUBTLE_BACKGROUND = 'rgba(255,255,255,0.05)';
const SUBTLE_HOVER_BACKGROUND = 'rgba(255,255,255,0.1)';

export const subtleHoverHandlers = {
  onMouseEnter: (e) => { e.target.style.background = SUBTLE_HOVER_BACKGROUND; },
  onMouseLeave: (e) => { e.target.style.background = SUBTLE_BACKGROUND; },
};

// Square icon button used in the toolbar row of the settings sub-views.
export const settingsToolbarButtonStyle = (theme) => ({
  background: SUBTLE_BACKGROUND,
  border: 'none',
  borderRadius: theme.borderRadius,
  padding: '8px 10px',
  color: theme.text,
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 500,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 0.2s',
  minWidth: '40px',
  minHeight: '40px'
});

export const SettingsBackButton = ({ theme, onBack }) => (
  <button
    onClick={onBack}
    style={settingsToolbarButtonStyle(theme)}
    {...subtleHoverHandlers}
    title="Back"
  >
    <ChevronLeft size={18} />
  </button>
);

// Accent icon button in the header bar (features, achievements, feedback, world clocks, settings).
export const HeaderIconButton = ({ theme, onClick, title, children }) => (
  <button
    onClick={onClick}
    style={{
      border: 'none',
      borderRadius: theme.borderRadius,
      padding: 10,
      color: theme.accent,
      cursor: 'pointer',
      transition: 'all 0.2s',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }}
    onMouseEnter={(e) => {
      e.target.style.background = `${theme.accent}20`;
      e.target.style.transform = 'scale(1.05)';
    }}
    onMouseLeave={(e) => {
      e.target.style.background = 'transparent';
      e.target.style.transform = 'scale(1)';
    }}
    title={title}
  >
    {children}
  </button>
);
