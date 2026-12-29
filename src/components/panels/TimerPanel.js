import React from 'react';
import { Play, Share } from 'lucide-react';
import { Button, Card, Chip, SectionHeader } from '../ui';
import { useDesign } from '../../design/DesignContext';

const QUICK_PRESETS = [
  { label: '10s', seconds: 10 },
  { label: '30s', seconds: 30 },
  { label: '1m', seconds: 60 },
  { label: '5m', seconds: 300 },
  { label: '10m', seconds: 600 },
  { label: '15m', seconds: 900 },
  { label: '25m', seconds: 1500 },
  { label: '45m', seconds: 2700 },
];

/**
 * TimerPanel Component
 * Handles single timer mode with HH:MM:SS input and quick presets
 */
const TimerPanel = ({
  inputHours,
  inputMinutes,
  inputSeconds,
  setInputHours,
  setInputMinutes,
  setInputSeconds,
  startTimer,
  shareCurrentTimer
}) => {
  const { label } = useDesign();

  const handleHoursChange = (e) => {
    const raw = e.target.value;
    if (raw === '') {
      setInputHours('');
      return;
    }

    const parsed = parseInt(raw, 10);
    if (!Number.isNaN(parsed)) {
      setInputHours(Math.max(0, parsed));
    }
  };

  const handleMinutesOrSecondsChange = (setter) => (e) => {
    const raw = e.target.value;
    if (raw === '') {
      setter('');
      return;
    }

    const parsed = parseInt(raw, 10);
    if (!Number.isNaN(parsed)) {
      setter(Math.max(0, Math.min(59, parsed)));
    }
  };

  const handleStartTimer = () => {
    const h = parseInt(inputHours) || 0;
    const m = parseInt(inputMinutes) || 0;
    const s = parseInt(inputSeconds) || 0;
    const totalSeconds = h * 3600 + m * 60 + s;
    if (totalSeconds > 0) startTimer(totalSeconds);
  };

  const hasInput = Boolean(inputHours || inputMinutes || inputSeconds);

  return (
    <Card className="ff-hero">
      <SectionHeader
        title={label('timer.heading')}
        actions={hasInput && (
          <Button variant="secondary" size="sm" icon={<Share size={14} aria-hidden="true" />} onClick={shareCurrentTimer}>
            Share
          </Button>
        )}
      />
      <p className="ff-hint ff-hint--intro">{label('timer.description')}</p>

      <div className="ff-duration">
        <div role="group" aria-label="Timer duration" className="ff-duration__fields">
          <div className="ff-duration__unit">
            <input type="number" inputMode="numeric" placeholder="00" aria-label="Hours" min={0} value={inputHours} onChange={handleHoursChange} className="ff-input ff-duration__input ff-timer-digits" />
            <span aria-hidden="true" className="ff-duration__unit-label">hr</span>
          </div>
          <span aria-hidden="true" className="ff-duration__sep">:</span>
          <div className="ff-duration__unit">
            <input type="number" inputMode="numeric" placeholder="00" aria-label="Minutes" min={0} max={59} value={inputMinutes} onChange={handleMinutesOrSecondsChange(setInputMinutes)} className="ff-input ff-duration__input ff-timer-digits" />
            <span aria-hidden="true" className="ff-duration__unit-label">min</span>
          </div>
          <span aria-hidden="true" className="ff-duration__sep">:</span>
          <div className="ff-duration__unit">
            <input type="number" inputMode="numeric" placeholder="00" aria-label="Seconds" min={0} max={59} value={inputSeconds} onChange={handleMinutesOrSecondsChange(setInputSeconds)} className="ff-input ff-duration__input ff-timer-digits" />
            <span aria-hidden="true" className="ff-duration__unit-label">sec</span>
          </div>
        </div>
        <Button
          size="lg"
          className="ff-duration__start"
          onClick={handleStartTimer}
          data-testid="start-timer-button"
          aria-label="Start timer"
          title="Start timer"
          icon={<Play size={20} aria-hidden="true" />}
        >
          {label('timer.start')}
        </Button>
      </div>

      <div id="timer-quick-presets-label" className="ff-label">Quick presets</div>
      <div role="group" aria-labelledby="timer-quick-presets-label" className="ff-preset-grid">
        {QUICK_PRESETS.map(preset => (
          <Chip key={preset.label} className="ff-chip--block" onClick={() => startTimer(preset.seconds)}>
            {preset.label}
          </Chip>
        ))}
      </div>
    </Card>
  );
};

export default TimerPanel;
