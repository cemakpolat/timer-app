import React, { Suspense, lazy } from 'react';
import LazyLoadingFallback from '../LazyLoadingFallback';
import TimerPanel from '../panels/TimerPanel';
import IntervalPanel from '../panels/IntervalPanel';
import StopwatchPanel from '../../features/timer/StopwatchPanel';
import FocusRoomsSection from '../../features/rooms/FocusRoomsSection';
import { SCENES } from '../../features/timer/scenes';
import { formatDate, formatTime } from '../../utils/formatters';

const AchievementsPanel = lazy(() => import('../panels/AchievementsPanel'));
const RoutinesPanel = lazy(() => import('../panels/RoutinesPanel'));

export default function MainPanel({ theme, timer, library, rooms, persistence, progress, navigation, sharing, customMusicFiles, activeBackground }) {
  const {
    activeScene,
    initialTime,
    inputHours,
    inputMinutes,
    inputSeconds,
    isRunning,
    isTransitioning,
    mode,
    pauseTimer,
    resetTimer,
    rest,
    rounds,
    sequence,
    setActiveScene,
    setInitialTime,
    setInputHours,
    setInputMinutes,
    setInputSeconds,
    setRest,
    setRounds,
    setSequence,
    setShowBuilder,
    setWork,
    showBuilder,
    startInterval,
    startSequence,
    startTimer,
    time,
    work,
  } = timer;
  const {
    cloneTemplateForEditing,
    collapsedGroups,
    confirmDelete,
    openEditTimer,
    setCollapsedGroups,
  } = library;
  const {
    activeFeatureTab,
    activeMainTab,
    setActiveFeatureTab,
    setActiveMainTab,
  } = navigation;
  const {
    saved,
    setSaved,
    timerVisualization,
  } = persistence;

  return (
    <Suspense fallback={<LazyLoadingFallback theme={theme} />}>
      {/* Focus Rooms Main Tab */}
      {activeMainTab === 'rooms' && !activeFeatureTab && !(isRunning || time > 0 || isTransitioning) && (
        <FocusRoomsSection
          theme={theme}
          rooms={rooms}
          timer={timer}
          activeBackground={activeBackground}
          timerVisualization={timerVisualization}
          customMusicFiles={customMusicFiles}
        />
      )}

      {/* Timer Main Tab - Show selected timer type */}
      {activeMainTab === 'timer' && !activeFeatureTab && !(isRunning || time > 0 || isTransitioning) && (
        <TimerPanel
          theme={theme}
          time={time}
          initialTime={initialTime}
          isRunning={isRunning}
          mode={mode}
          work={work}
          rest={rest}
          rounds={rounds}
          inputHours={inputHours}
          inputMinutes={inputMinutes}
          inputSeconds={inputSeconds}
          setInputHours={setInputHours}
          setInputMinutes={setInputMinutes}
          setInputSeconds={setInputSeconds}
          setInitialTime={setInitialTime}
          setWork={setWork}
          setRest={setRest}
          setRounds={setRounds}
          startTimer={startTimer}
          shareCurrentTimer={sharing?.shareCurrentTimer}
          pauseTimer={pauseTimer}
          resetTimer={resetTimer}
          formatTime={formatTime}
          savedTimers={saved}
          setSavedTimers={setSaved}
          collapsedGroups={collapsedGroups}
          setCollapsedGroups={setCollapsedGroups}
          confirmDelete={confirmDelete}
          activeScene={activeScene}
          setActiveScene={setActiveScene}
          SCENES={SCENES}
          showBuilder={showBuilder}
          setShowBuilder={setShowBuilder}
          sequence={sequence}
          setSequence={setSequence}
          startSequence={startSequence}
          activeMainTab={activeMainTab}
        />
      )}

      {/* Timer Feature Tabs */}
      {activeMainTab === 'timer' && activeFeatureTab === 'interval' && !(isRunning || time > 0 || isTransitioning) && (
        <IntervalPanel
          theme={theme}
          time={time}
          isRunning={isRunning}
          work={work}
          rest={rest}
          rounds={rounds}
          setWork={setWork}
          setRest={setRest}
          setRounds={setRounds}
          startInterval={startInterval}
          shareCurrentTimer={sharing?.shareCurrentTimer}
          pauseTimer={pauseTimer}
          resetTimer={resetTimer}
          formatTime={formatTime}
          activeScene={activeScene}
          setActiveScene={setActiveScene}
          SCENES={SCENES}
        />
      )}

      {/* Routines Main Tab */}
      {activeMainTab === 'routines' && !activeFeatureTab && !(isRunning || time > 0 || isTransitioning) && (
        <Suspense fallback={<LazyLoadingFallback theme={theme} />}>
              <RoutinesPanel
                theme={theme}
            savedSequences={saved.filter(t => t.isSequence)}
            savedTimers={saved.filter(t => !t.isSequence)}
            onStartRoutine={timer.startRoutine}
            onCreateRoutineRoom={rooms.openRoutineRoomTemplateSelector}
            onCreateRoomWithTemplate={rooms.openCreateRoomWithTemplate}
            onCloneTemplate={async (cloneData) => {
              return cloneTemplateForEditing(cloneData);
            }}
            onDeleteRoutine={(id) => {
              setSaved(prev => prev.filter(t => t.name.toLowerCase().trim() !== id.toLowerCase().trim()));
              window.dispatchEvent(new CustomEvent('app-toast', {
                detail: {
                  message: 'Routine deleted',
                  type: 'success',
                  ttl: 2000
                }
              }));
            }}
            onEditRoutine={(routine) => {
              openEditTimer(routine);
            }}
            onCreateNewRoutine={() => {
              setActiveMainTab('timer');
              setActiveFeatureTab('composite');
              setShowBuilder(true);
            }}
          />
        </Suspense>
      )}

      {/* Feature Tabs for Rooms */}
      {activeMainTab === 'rooms' && activeFeatureTab === 'achievements' && !(isRunning || time > 0 || isTransitioning) && (
        <AchievementsPanel
          theme={theme}
          ACHIEVEMENTS={progress.achievementDefinitions}
          achievements={persistence.achievements}
          getSmartSuggestions={progress.getSmartSuggestions}
          dailyChallenge={persistence.dailyChallenge}
          timeCapsules={persistence.timeCapsules}
          showCapsuleInput={progress.showCapsuleInput}
          capsuleMessage={progress.capsuleMessage}
          history={persistence.history}
          setShowCapsuleInput={progress.setShowCapsuleInput}
          setCapsuleMessage={progress.setCapsuleMessage}
          createTimeCapsule={progress.createTimeCapsule}
          exportData={persistence.exportData}
          importData={persistence.importData}
          formatDate={formatDate}
          onClose={() => setActiveFeatureTab(null)}
        />
      )}

      {activeMainTab === 'timer' && activeFeatureTab === 'stopwatch' && !(isRunning || time > 0 || isTransitioning) && (
        <StopwatchPanel theme={theme} timer={timer} />
      )}

      {activeMainTab === 'timer' && activeFeatureTab === 'achievements' && !(isRunning || time > 0 || isTransitioning) && (
        <AchievementsPanel theme={theme} formatDate={formatDate} />
      )}
    </Suspense>
  );
}
