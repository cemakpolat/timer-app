import React from 'react';
import Header from '../Header';
import { getTextOpacity } from '../../utils/colorContrast';
import { AMBIENT_SOUNDS } from '../../utils/constants';
import { SCENES } from '../../features/timer/scenes';

export default function AppHeader({ theme, settings, persistence, media, breakReminders, navigation }) {
  const {
    setActiveFeatureTab,
    setActiveMainTab,
  } = navigation;
  const {
    cleanMode,
    timerVisualization,
  } = persistence;
  const {
    alarmVolume,
    ambientSoundType,
    ambientVolume,
    effectiveTheme,
    getCustomMusicUrl,
    setTheme,
    themeOpacity,
    weatherEffect,
  } = settings;
  const {
    ambientAudioRef,
    getSoundFile,
    startAmbient,
    stopAmbient,
  } = media;
  const {
    setVideoAudioEnabled,
    setVideoLoopFade,
    videoAudioEnabled,
    videoLoopFade,
  } = media.background;
  const {
    addRemoteBackgroundImageSource,
    deleteBackgroundImage,
    deleteRemoteBackgroundImageSource,
    getAllBackgroundImages,
    getBackgroundImageUrl,
    refreshRemoteBackgroundImages,
    releaseBackgroundImageUrl,
    remoteBackgroundImageSourceStatuses,
    remoteBackgroundImageSources,
    selectedBackgroundId,
    setSelectedBackgroundId,
    uploadBackgroundImage,
  } = media.background.images;
  const {
    activeSlideSetId,
    addImageToSet,
    addVideoToSet,
    createSlideSet,
    deleteSlideSet,
    removeImageFromSet,
    removeMediaItemFromSet,
    renameSlideSet,
    setActiveSlideSetId,
    setSlideInterval,
    setSlideTransition,
    slideSets,
  } = media.background.slides;
  const {
    addRemoteBackgroundVideoSource,
    deleteBackgroundVideo,
    deleteRemoteBackgroundVideoSource,
    getAllBackgroundVideos,
    getBackgroundVideoUrl,
    refreshRemoteBackgroundVideos,
    releaseBackgroundVideoUrl,
    remoteBackgroundVideoSourceStatuses,
    remoteBackgroundVideoSources,
    selectedVideoId,
    setSelectedVideoId,
    uploadBackgroundVideo,
  } = media.background.videos;
  const {
    addLocalMusicSource,
    addMusicSelection,
    addRemoteMusicSource,
    availableMusicAssets,
    deleteMusicSource,
    getMusicSelectionStatus,
    musicSelections,
    musicSourceStatuses,
    musicSources,
    refreshMusicLibrary,
    releaseMusicSelectionUrl,
    removeMusicSelection,
    reorderMusicSelection,
    resolveMusicSelectionUrl,
    supportsLocalFolders: supportsLocalMusicFolders,
  } = media.musicLibrary;

  return (
    <Header
      theme={theme || effectiveTheme}
      themeOpacity={themeOpacity}
      setThemeOpacity={settings.setThemeOpacity}
      onShowInfo={() => settings.setShowInfoModal(true)}
      onShowAchievements={() => {
        setActiveMainTab('rooms');
        setActiveFeatureTab('achievements');
      }}
      onShowFeedback={() => settings.setShowFeedbackModal(true)}
      onShowWorldClocks={() => settings.setShowWorldClocks(true)}
      onShowSettings={() => settings.setShowSettings(!settings.showSettings)}
      showSettings={settings.showSettings}
      setShowSettings={settings.setShowSettings}
      settingsView={settings.settingsView}
      setSettingsView={settings.setSettingsView}
      cleanMode={cleanMode}
      toggleCleanMode={persistence.toggleCleanMode}
      themes={settings.themes}
      setTheme={setTheme}
      setEditingTheme={settings.setEditingTheme}
      setShowColorPicker={settings.setShowColorPicker}
      alarmVolume={alarmVolume}
      setAlarmVolume={settings.setAlarmVolume}
      ambientVolume={ambientVolume}
      setAmbientVolume={settings.setAmbientVolume}
      getTextOpacity={getTextOpacity}
      weatherEffect={weatherEffect}
      setWeatherEffect={settings.setWeatherEffect}
      weatherEffectFavorites={settings.weatherEffectFavorites}
      setWeatherEffectFavorites={settings.setWeatherEffectFavorites}
      SCENES={SCENES}
      AMBIENT_SOUNDS={AMBIENT_SOUNDS}
      ambientSound={ambientSoundType}
      setAmbientSound={settings.setAmbientSoundType}
      setEditingWeather={settings.setEditingWeather}
      customMusicFiles={settings.customMusicFiles}
      musicSelections={musicSelections}
      musicSources={musicSources}
      musicSourceStatuses={musicSourceStatuses}
      availableMusicAssets={availableMusicAssets}
      addRemoteMusicSource={addRemoteMusicSource}
      addLocalMusicSource={addLocalMusicSource}
      deleteMusicSource={deleteMusicSource}
      refreshMusicLibrary={refreshMusicLibrary}
      addMusicSelection={addMusicSelection}
      removeMusicSelection={removeMusicSelection}
      reorderMusicSelection={reorderMusicSelection}
      resolveMusicSelectionUrl={resolveMusicSelectionUrl}
      releaseMusicSelectionUrl={releaseMusicSelectionUrl}
      getMusicSelectionStatus={getMusicSelectionStatus}
      supportsLocalMusicFolders={supportsLocalMusicFolders}
      uploadCustomMusic={settings.uploadCustomMusic}
      deleteCustomMusic={settings.deleteCustomMusic}
      getCustomMusicUrl={getCustomMusicUrl}
      ensureCustomMusicUrl={settings.ensureCustomMusicUrl}
      getSoundFile={getSoundFile}
      renameCustomMusic={settings.renameCustomMusic}
      startAmbient={startAmbient}
      stopAmbient={stopAmbient}
      ambientAudioRef={ambientAudioRef}
      // Background images props
      selectedBackgroundId={selectedBackgroundId}
      setSelectedBackgroundId={setSelectedBackgroundId}
      getAllBackgroundImages={getAllBackgroundImages}
      getBackgroundImageUrl={getBackgroundImageUrl}
      releaseBackgroundImageUrl={releaseBackgroundImageUrl}
      uploadBackgroundImage={uploadBackgroundImage}
      deleteBackgroundImage={deleteBackgroundImage}
      remoteBackgroundImageSources={remoteBackgroundImageSources}
      remoteBackgroundImageSourceStatuses={remoteBackgroundImageSourceStatuses}
      addRemoteBackgroundImageSource={addRemoteBackgroundImageSource}
      deleteRemoteBackgroundImageSource={deleteRemoteBackgroundImageSource}
      refreshRemoteBackgroundImages={refreshRemoteBackgroundImages}
      // Slide set props
      slideSets={slideSets}
      activeSlideSetId={activeSlideSetId}
      createSlideSet={createSlideSet}
      deleteSlideSet={deleteSlideSet}
      renameSlideSet={renameSlideSet}
      setSlideInterval={setSlideInterval}
      setSlideTransition={setSlideTransition}
      addImageToSet={addImageToSet}
      addVideoToSet={addVideoToSet}
      removeImageFromSet={removeImageFromSet}
      removeMediaItemFromSet={removeMediaItemFromSet}
      setActiveSlideSetId={setActiveSlideSetId}
      // Video background props
      selectedVideoId={selectedVideoId}
      setSelectedVideoId={setSelectedVideoId}
      getAllBackgroundVideos={getAllBackgroundVideos}
      getBackgroundVideoUrl={getBackgroundVideoUrl}
      releaseBackgroundVideoUrl={releaseBackgroundVideoUrl}
      uploadBackgroundVideo={uploadBackgroundVideo}
      deleteBackgroundVideo={deleteBackgroundVideo}
      remoteBackgroundVideoSources={remoteBackgroundVideoSources}
      remoteBackgroundVideoSourceStatuses={remoteBackgroundVideoSourceStatuses}
      addRemoteBackgroundVideoSource={addRemoteBackgroundVideoSource}
      deleteRemoteBackgroundVideoSource={deleteRemoteBackgroundVideoSource}
      videoLoopFade={videoLoopFade}
      setVideoLoopFade={setVideoLoopFade}
      videoAudioEnabled={videoAudioEnabled}
      setVideoAudioEnabled={setVideoAudioEnabled}
      refreshRemoteBackgroundVideos={refreshRemoteBackgroundVideos}
      breakReminderSettings={breakReminders.breakReminderSettings}
      updateBreakReminderSettings={breakReminders.updateBreakReminderSettings}
      toggleBreakReminders={breakReminders.toggleBreakReminders}
      toggleBreakReminder={breakReminders.toggleBreakReminder}
      setBreakReminderInterval={breakReminders.setBreakReminderInterval}
      notificationsGranted={breakReminders.notificationsGranted}
      requestNotificationPermission={breakReminders.requestNotificationPermission}
      BREAK_REMINDERS={breakReminders.BREAK_REMINDERS}
      // Timer visualization props
      timerVisualization={timerVisualization}
      setTimerVisualization={persistence.setTimerVisualization}
      // Border radius props
      customBorderRadius={settings.customBorderRadius}
      setCustomBorderRadius={settings.setCustomBorderRadius}
    />
  );
}
