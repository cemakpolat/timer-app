import React, { useEffect } from 'react';
import { RotateCcw, Clock, Zap, ChevronRight, Users, ListChecks } from 'lucide-react';
import { useDesign } from '../../design/DesignContext';
import useElementHeightVar from '../../hooks/useElementHeightVar';

const MAIN_TAB_ICONS = { rooms: Users, timer: Clock, routines: ListChecks };
const TIMER_TYPE_ICONS = { interval: Zap, timerblocks: Clock, stopwatch: RotateCcw, composite: ChevronRight };

export default function NavigationTabs({ theme, cleanMode, timer, navigation }) {
  const { isRunning, isTransitioning, setMode, setShowBuilder, time } = timer;
  const { activeFeatureTab, activeMainTab, setActiveFeatureTab, setActiveMainTab } = navigation;
  const { design, label } = useDesign();
  const { mainTabs, timerTypes } = design.layout;

  // Keep the active section valid when the design hides it
  useEffect(() => {
    if (mainTabs.length && !mainTabs.includes(activeMainTab)) {
      setActiveMainTab(mainTabs[0]);
      setActiveFeatureTab(null);
    }
  }, [mainTabs, activeMainTab, setActiveMainTab, setActiveFeatureTab]);

  const showNav = !(theme.isCleanMode || cleanMode) && !isRunning && time === 0 && !isTransitioning;
  const navRef = useElementHeightVar('--ff-bottom-nav-height', showNav);
  if (!showNav) return null;

  const selectTimerType = (value) => {
    setActiveFeatureTab(value);
    if (value === 'composite') {
      setMode('sequence');
      setShowBuilder(true);
    } else {
      setMode(value);
    }
  };

  return (
    <>
      <nav ref={navRef} aria-label="Main sections" className="ff-seg ff-glass ff-mainnav">
        {mainTabs.map((value) => {
          const Icon = MAIN_TAB_ICONS[value];
          return (
            <button
              key={value}
              type="button"
              className="ff-seg__item"
              aria-current={activeMainTab === value ? 'page' : undefined}
              onClick={() => {
                setActiveMainTab(value);
                setActiveFeatureTab(null);
              }}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label(`tab.${value}`)}</span>
            </button>
          );
        })}
      </nav>

      {activeMainTab === 'timer' && (
        <div role="group" aria-label="Timer types" className="ff-seg ff-seg--sub">
          {timerTypes.map((value) => {
            const Icon = TIMER_TYPE_ICONS[value];
            return (
              <button
                key={value}
                type="button"
                className="ff-seg__item"
                aria-pressed={activeFeatureTab === value}
                onClick={() => selectTimerType(value)}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{label(`timerType.${value}`)}</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
