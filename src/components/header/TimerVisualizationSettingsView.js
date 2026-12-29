import React from 'react';
import { SettingsBackButton } from './headerShared';
import TimerVisualizationSelector from '../TimerVisualizationSelector';
import '../../styles/ff-views.css';

const TimerVisualizationSettingsView = ({ theme, getTextOpacity, setSettingsView, timerVisualization, setTimerVisualization }) => (
  <div className="ff-view">
    <div className="ff-settings__header">
      <SettingsBackButton theme={theme} onBack={() => setSettingsView('main')} />
      <div className="ff-settings__title ff-settings__title--inline">Timer Visualization</div>
    </div>
    <TimerVisualizationSelector
      currentVisualization={timerVisualization}
      onVisualizationChange={setTimerVisualization}
      theme={theme}
      getTextOpacity={getTextOpacity}
    />
  </div>
);

export default TimerVisualizationSettingsView;
