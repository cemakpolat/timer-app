import React from 'react';
import IntervalPanel from '../panels/IntervalPanel';
import CompositePanel from '../panels/CompositePanel';
import TimerLibrarySection from '../../features/timer/TimerLibrarySection';
import { inputStyle } from '../../utils/colorContrast';

export default function IdlePanels({ theme, timer, library, saved, navigation, sharing }) {
  const {
    isRunning,
    isTransitioning,
    moveSequenceStep,
    rest,
    rounds,
    seqName,
    sequence,
    setRest,
    setRounds,
    setSeqName,
    setSequence,
    setShowBuilder,
    setWork,
    showBuilder,
    startInterval,
    startSequence,
    time,
    work,
  } = timer;
  const {
    saveSequence,
  } = library;
  const {
    activeFeatureTab,
    activeMainTab,
  } = navigation;
  const {
    shareCurrentTimer,
    shareTimerGroup,
  } = sharing;

  return (
    <>
      {/* Interval Tab Content */}
      {activeMainTab === 'interval' && !activeFeatureTab && (
        <IntervalPanel
          theme={theme}
          work={work}
                         rest={rest}
          rounds={rounds}
          setWork={setWork}
          setRest={setRest}
          setRounds={setRounds}
          startInterval={startInterval}
          shareCurrentTimer={shareCurrentTimer}
        />
      )}

      {/* Composite Tab Content */}
      {activeMainTab === 'composite' && !activeFeatureTab && (
        <CompositePanel
          theme={theme}
          showBuilder={showBuilder}
          setShowBuilder={setShowBuilder}
          seqName={seqName}
          setSeqName={setSeqName}
          sequence={sequence}
          setSequence={setSequence}
          moveSequenceStep={moveSequenceStep}
          startSequence={startSequence}
          saveSequence={saveSequence}
          inputStyle={inputStyle}
        />
      )}

      {/* Composite Panel for Composite tab - moved upwards */}
      {activeMainTab === 'timer' && activeFeatureTab === 'composite' && !(isRunning || time > 0 || isTransitioning) && (
        <CompositePanel
          theme={theme}
          showBuilder={showBuilder}
          setShowBuilder={setShowBuilder}
          seqName={seqName}
          setSeqName={setSeqName}
          sequence={sequence}
          setSequence={setSequence}
          moveSequenceStep={moveSequenceStep}
          startSequence={startSequence}
          saveSequence={saveSequence}
          inputStyle={inputStyle}
        />
      )}

      {/* Your Timers Section - Shows only on TimerBlocks and Composite tabs */}
      {activeMainTab === 'timer' && (activeFeatureTab === 'timerblocks' || activeFeatureTab === 'composite') && !(isRunning || time > 0 || isTransitioning) && (
        <TimerLibrarySection theme={theme} activeMainTab={activeMainTab} activeFeatureTab={activeFeatureTab} timer={timer} library={library} saved={saved} shareTimerGroup={shareTimerGroup} />
      )}
    </>
  );
}
