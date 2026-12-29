import React from 'react';
import { SettingsBackButton } from './headerShared';
import TimerVisualizationSelector from '../TimerVisualizationSelector';

const TimerVisualizationSettingsView = ({ theme, getTextOpacity, setSettingsView, timerVisualization, setTimerVisualization }) => (
  <>
    {/* Back Button and Title */}
    <div style={{ display: 'flex', gap: 6, marginBottom: 8, alignItems: 'center' }}>
      <SettingsBackButton theme={theme} onBack={() => setSettingsView('main')} />
      <div style={{ fontSize: 16, fontWeight: 600, color: theme.text }}>
        Timer Visualization
      </div>
    </div>
    <TimerVisualizationSelector
      currentVisualization={timerVisualization}
      onVisualizationChange={setTimerVisualization}
      theme={theme}
      getTextOpacity={getTextOpacity}
    />
  </>
);

export default TimerVisualizationSettingsView;
