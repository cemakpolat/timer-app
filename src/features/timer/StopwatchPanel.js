import React from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';
import { getContrastColor } from '../../utils/colorContrast';
import { formatTime } from '../../utils/formatters';

export default function StopwatchPanel({ theme, timer }) {
  const { cancelStopwatch, isRunning, resetStopwatch, time, toggleStopwatch } = timer;

  return (
    <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 15, marginBottom: 24 }}>
      <h2 style={{ fontSize: 18, margin: 0, marginBottom: 16 }}>Stopwatch</h2>
      <div style={{ textAlign: 'center', fontSize: 48, fontWeight: 300, borderRadius: theme.borderRadius, marginBottom: 24 }}>
        {formatTime(time)}
      </div>
      <div style={{ display: 'flex', borderRadius: theme.borderRadius, justifyContent: 'center', gap: 16 }}>
        <button onClick={toggleStopwatch} style={{ background: theme.accent, border: 'none', borderRadius: theme.borderRadius, padding: '16px', color: getContrastColor(theme.accent), cursor: 'pointer', fontSize: 16 }}>
          {isRunning ? <Pause size={20} /> : <Play size={20} />}
        </button>
        <button onClick={resetStopwatch} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: theme.borderRadius, padding: '16px', color: theme.text, cursor: 'pointer', fontSize: 16 }}>
          <RotateCcw size={20} />
        </button>
        <button onClick={cancelStopwatch} style={{ background: 'rgba(239, 68, 68, 0.8)', border: 'none', borderRadius: theme.borderRadius, padding: '16px', color: '#ffffff', cursor: 'pointer', fontSize: 16 }}>
          <X size={20} />
        </button>
      </div>
    </div>
  );
}
