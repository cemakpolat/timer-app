import React, { useEffect, useId, useState } from 'react';
import { Share, Zap } from 'lucide-react';
import { Button, Card, SectionHeader } from '../ui';
import { useDesign } from '../../design/DesignContext';

const applyNumber = (raw, setter, fallback = 0) => {
  const parsed = parseInt(raw, 10);
  setter(Number.isNaN(parsed) ? fallback : Math.max(0, parsed));
};

// Numeric field that keeps a local draft so the user can clear it while typing
function NumberField({ label, value, onCommit }) {
  const id = useId();
  const [draft, setDraft] = useState(String(value ?? ''));

  useEffect(() => {
    setDraft(String(value ?? ''));
  }, [value]);

  return (
    <div className="ff-field">
      <label htmlFor={id} className="ff-field__label">{label}</label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        className="ff-input ff-input--number"
        value={draft}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          if (raw !== '') applyNumber(raw, onCommit);
        }}
        onBlur={() => {
          if (draft === '') {
            setDraft('0');
            onCommit(0);
            return;
          }
          applyNumber(draft, onCommit);
        }}
      />
    </div>
  );
}

/**
 * IntervalPanel Component
 * Handles Pomodoro/interval timer with work/rest cycles
 */
const IntervalPanel = ({
  work,
  rest,
  rounds,
  setWork,
  setRest,
  setRounds,
  startInterval,
  shareCurrentTimer
}) => {
  const { label } = useDesign();

  return (
    <Card>
      <SectionHeader
        title={label('interval.heading')}
        actions={shareCurrentTimer && (
          <Button variant="secondary" size="sm" icon={<Share size={14} aria-hidden="true" />} onClick={shareCurrentTimer}>
            Share
          </Button>
        )}
      />

      <div className="ff-field-grid">
        <NumberField label="Work (sec)" value={work} onCommit={setWork} />
        <NumberField label="Rest (sec)" value={rest} onCommit={setRest} />
        <NumberField label="Rounds" value={rounds} onCommit={setRounds} />
      </div>

      <Button size="lg" block icon={<Zap size={20} aria-hidden="true" />} onClick={startInterval}>
        {label('interval.start')}
      </Button>
    </Card>
  );
};

export default IntervalPanel;
