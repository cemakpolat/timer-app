import React from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';
import { Button, Card, SectionHeader } from '../../components/ui';
import { useDesign } from '../../design/DesignContext';
import { formatTime } from '../../utils/formatters';

export default function StopwatchPanel({ timer }) {
  const { cancelStopwatch, isRunning, resetStopwatch, time, toggleStopwatch } = timer;
  const { label } = useDesign();

  return (
    <Card className="ff-hero">
      <SectionHeader title={label('stopwatch.heading')} />
      <div className="ff-stopwatch__digits ff-timer-digits">{formatTime(time)}</div>
      <div className="ff-control-row">
        <Button variant="secondary" size="lg" onClick={resetStopwatch} aria-label="Reset stopwatch" icon={<RotateCcw size={20} aria-hidden="true" />} />
        <Button
          size="lg"
          className="ff-control-row__primary"
          onClick={toggleStopwatch}
          icon={isRunning ? <Pause size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" />}
        >
          {isRunning ? 'Pause' : 'Start'}
        </Button>
        <Button variant="danger" size="lg" onClick={cancelStopwatch} aria-label="Stop stopwatch" icon={<X size={20} aria-hidden="true" />} />
      </div>
    </Card>
  );
}
