import React from 'react';
import { Circle, CircleDot, BarChart3, Clock, Layers, Check } from 'lucide-react';

const VISUALIZATIONS = [
  { id: 'default', name: 'Classic Digital', description: 'The standard large countdown', icon: Circle },
  { id: 'compact', name: 'Apple Style', description: 'Compact ring display', icon: CircleDot },
  { id: 'minimal', name: 'Minimalist', description: 'Immersive, distraction-free', icon: BarChart3 },
  { id: 'cardStack', name: 'Card Stack', description: 'Steps shown as stacked cards', icon: Layers },
  { id: 'timeline', name: 'Timeline', description: 'Split view of every step', icon: Clock },
];

const TimerVisualizationSelector = ({ currentVisualization, onVisualizationChange }) => (
  <div className="ff-option-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
    {VISUALIZATIONS.map((viz) => {
      const Icon = viz.icon;
      const isSelected = currentVisualization === viz.id;

      return (
        <button
          key={viz.id}
          type="button"
          className="ff-option"
          aria-pressed={isSelected}
          onClick={() => onVisualizationChange(viz.id)}
        >
          <span className="ff-option__icon" aria-hidden="true">
            <Icon size={20} strokeWidth={1.75} />
          </span>
          <span className="ff-option__text" style={{ flex: 1 }}>
            <span className="ff-option__title">{viz.name}</span>
            <span className="ff-option__desc">{viz.description}</span>
          </span>
          {isSelected && <Check size={18} strokeWidth={1.75} aria-hidden="true" style={{ color: 'var(--ff-accent)', flex: 'none' }} />}
        </button>
      );
    })}
  </div>
);

export default TimerVisualizationSelector;
