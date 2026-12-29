import React from 'react';
import { RotateCcw, Clock, Zap, ChevronRight, Users, ListChecks } from 'lucide-react';
import { getContrastColor, getTextOpacity } from '../../utils/colorContrast';

export default function NavigationTabs({ theme, cleanMode, timer, navigation }) {
  const {
    isRunning,
    isTransitioning,
    setMode,
    setShowBuilder,
    time,
  } = timer;
  const {
    activeFeatureTab,
    activeMainTab,
    setActiveFeatureTab,
    setActiveMainTab,
  } = navigation;

  return (
    <>
            {/* Primary Navigation Tabs - RESTRUCTURED */}
            {/* Hide navigation in Clean Mode when not running */}
            {!(theme.isCleanMode || cleanMode) && !isRunning && time === 0 && !isTransitioning && (
              <nav aria-label="Main sections" style={{ display: 'flex', gap: 6, marginBottom: 16, background: theme.card, borderRadius: theme.borderRadius, padding: 6 }}>
                {[
                  { label: 'Focus Rooms', value: 'rooms', icon: Users },
                  { label: 'Timer', value: 'timer', icon: Clock },
                  { label: 'Routines', value: 'routines', icon: ListChecks }
                ].map(tab => (
                  <button
                    key={tab.value}
                    aria-current={activeMainTab === tab.value ? 'page' : undefined}
                    onClick={() => {
                      setActiveMainTab(tab.value);
                      setActiveFeatureTab(null); // Clear feature tab when switching main tabs
                    }}
                    style={{
                      flex: 1,
                      background: activeMainTab === tab.value ? theme.accent : 'transparent',
                      border: 'none',
                      borderRadius: theme.borderRadius,
                      padding: '8px 6px',
                      color: activeMainTab === tab.value ? getContrastColor(theme.accent) : theme.text,
                      cursor: 'pointer',
                      fontSize: 11,
                      fontWeight: 600,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                      transition: 'all 0.2s'
                    }}
                  >
                    <tab.icon className="tab-icon" size={16} aria-hidden="true" />
                    <span className="tab-label" style={{ marginTop: 4, fontSize: 11 }}>{tab.label}</span>
                  </button>
                ))}
              </nav>
            )}

            {/* Secondary Navigation Tabs - Timer Sub-tabs */}
            {/* Hide in Clean Mode when not running */}
            {!(theme.isCleanMode || cleanMode) && !isRunning && time === 0 && !isTransitioning && activeMainTab === 'timer' && (
              <div role="group" aria-label="Timer types" style={{ display: 'flex', gap: 8, marginBottom: 16, justifyContent: 'center' }}>
                {[
                  { label: 'Interval', value: 'interval', icon: Zap },
                  { label: 'TimerBlocks', value: 'timerblocks', icon: Clock },
                  { label: 'Stopwatch', value: 'stopwatch', icon: RotateCcw },
                  { label: 'Composite', value: 'composite', icon: ChevronRight }
                ].map(tab => (
                  <button
                    key={tab.value}
                    aria-pressed={activeFeatureTab === tab.value}
                    onClick={() => {
                      setActiveFeatureTab(tab.value);
                      if (tab.value === 'composite') {
                        setMode('sequence');
                        setShowBuilder(true);
                      } else {
                        setMode(tab.value);
                      }
                    }}
                    title={tab.label}
                    style={{
                      background: activeFeatureTab === tab.value ? theme.accent : 'rgba(255,255,255,0.05)',
                      border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                      borderRadius: theme.borderRadius,
                      padding: 10,
                      color: activeFeatureTab === tab.value ? getContrastColor(theme.accent) : getTextOpacity(theme, 0.75),
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s'
                    }}
                  >
                    <tab.icon className="tab-icon" size={18} aria-hidden="true" />
                    <span className="tab-label" style={{ marginLeft: 8, fontSize: 13 }}>{tab.label}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Secondary Navigation Tabs - Other Features */}
            {/* Hide in Clean Mode when not running */}
            {!(theme.isCleanMode || cleanMode) && !isRunning && time === 0 && !isTransitioning && activeMainTab !== 'timer' && (
              <div style={{ display: 'flex', gap: 6, marginBottom: 16, overflowX: 'auto' }}>
                {activeMainTab === 'rooms' && [].map(tab => (
                  <button
                    key={tab.value}
                    onClick={() => setActiveFeatureTab(activeFeatureTab === tab.value ? null : tab.value)}
                    style={{
                      flex: 1,
                      background: activeFeatureTab === tab.value ? 'rgba(255,255,255,0.1)' : 'transparent',
                      border: `1px solid ${getTextOpacity(theme, 0.1)}`,
                      borderRadius: theme.borderRadius,
                      padding: '8px 10px',
                      color: activeFeatureTab === tab.value ? getContrastColor(theme.accent) : getTextOpacity(theme, 0.6),
                      cursor: 'pointer',
                      fontSize: 11,
                      fontWeight: 500,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      whiteSpace: 'nowrap',
                      transition: 'all 0.2s'
                    }}
                  >
                    <tab.icon className="tab-icon" size={14} />
                    <span className="tab-label" style={{ marginLeft: 8, fontSize: 11 }}>{tab.label}</span>
                  </button>
                ))}
              </div>
            )}
    </>
  );
}
