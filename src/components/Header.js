import React, { useCallback, useRef, useState } from 'react';
import { Trophy, SlidersHorizontal, Earth, Focus, ScanEye, Heart } from 'lucide-react';
import BackgroundImagesPanel from './panels/BackgroundImagesPanel';
import SettingsMenu from './header/SettingsMenu';
import SettingsMainMenu from './header/SettingsMainMenu';
import DesignSettingsView from './header/DesignSettingsView';
import DataSettingsView from './header/DataSettingsView';
import ThemesSettingsView from './header/ThemesSettingsView';
import WeatherSettingsView from './header/WeatherSettingsView';
import SoundSettingsView from './header/SoundSettingsView';
import BreakRemindersSettingsView from './header/BreakRemindersSettingsView';
import TimerVisualizationSettingsView from './header/TimerVisualizationSettingsView';
import HeaderActions from './header/HeaderActions';
import { useDesign } from '../design/DesignContext';
import { getHeaderActionLayout } from '../design/designEngine';
import useHeaderMusicPlayer from './header/useHeaderMusicPlayer';
import MusicMiniPlayer from './header/MusicMiniPlayer';
import MusicLibraryDialog from './header/MusicLibraryDialog';
import SupportModal from './header/SupportModal';
import OpacityModal from './header/OpacityModal';
import BorderRadiusModal from './header/BorderRadiusModal';
import AssistantSettingsView from '../features/assistant/AssistantSettingsView';
import { useAssistantToolGroup } from '../features/assistant/toolRegistry';
import { buildMusicTools } from '../features/assistant/musicTools';

const Header = ({
  theme,
  themeOpacity,
  setThemeOpacity,
  onShowInfo,
  onShowAchievements,
  onShowFeedback,
  onShowWorldClocks,
  showSettings,
  setShowSettings,
  settingsView,
  setSettingsView,
  cleanMode,
  toggleCleanMode,
  themes,
  setTheme,
  setEditingTheme,
  setShowColorPicker,
  alarmVolume,
  setAlarmVolume,
  ambientVolume,
  setAmbientVolume,
  getTextOpacity,
  weatherEffect,
  setWeatherEffect,
  weatherEffectFavorites,
  setWeatherEffectFavorites,
  SCENES,
  AMBIENT_SOUNDS,
  ambientSound,
  setAmbientSound,
  setEditingWeather,
  customMusicFiles,
  musicSelections,
  musicSources,
  musicSourceStatuses,
  availableMusicAssets,
  addRemoteMusicSource,
  addLocalMusicSource,
  deleteMusicSource,
  refreshMusicLibrary,
  addMusicSelection,
  removeMusicSelection,
  reorderMusicSelection,
  resolveMusicSelectionUrl,
  releaseMusicSelectionUrl,
  getMusicSelectionStatus,
  supportsLocalMusicFolders,
  uploadCustomMusic,
  deleteCustomMusic,
  getCustomMusicUrl,
  ensureCustomMusicUrl,
  getSoundFile,
  renameCustomMusic,
  startAmbient,
  stopAmbient,
  ambientAudioRef,
  // Background images
  selectedBackgroundId,
  setSelectedBackgroundId,
  getAllBackgroundImages,
  getBackgroundImageUrl,
  releaseBackgroundImageUrl,
  uploadBackgroundImage,
  deleteBackgroundImage,
  remoteBackgroundImageSources,
  remoteBackgroundImageSourceStatuses,
  addRemoteBackgroundImageSource,
  deleteRemoteBackgroundImageSource,
  refreshRemoteBackgroundImages,
  // Slide sets
  slideSets,
  activeSlideSetId,
  createSlideSet,
  deleteSlideSet,
  renameSlideSet,
  setSlideInterval,
  setSlideTransition,
  addImageToSet,
  addVideoToSet,
  removeImageFromSet,
  removeMediaItemFromSet,
  setActiveSlideSetId,
  // Video background
  selectedVideoId,
  setSelectedVideoId,
  getAllBackgroundVideos,
  getBackgroundVideoUrl,
  releaseBackgroundVideoUrl,
  uploadBackgroundVideo,
  deleteBackgroundVideo,
  remoteBackgroundVideoSources,
  remoteBackgroundVideoSourceStatuses,
  addRemoteBackgroundVideoSource,
  deleteRemoteBackgroundVideoSource,
  refreshRemoteBackgroundVideos,
  videoLoopFade,
  setVideoLoopFade,
  videoAudioEnabled,
  setVideoAudioEnabled,
  // Break reminders
  breakReminderSettings,
  updateBreakReminderSettings,
  toggleBreakReminders,
  toggleBreakReminder,
  setBreakReminderInterval,
  notificationsGranted,
  requestNotificationPermission,
  BREAK_REMINDERS,
  // Timer visualization
  timerVisualization,
  setTimerVisualization,
  // Border radius
  customBorderRadius,
  setCustomBorderRadius

}) => {
  const [showOpacityModal, setShowOpacityModal] = useState(false);
  const [showBorderRadiusModal, setShowBorderRadiusModal] = useState(false);
  const [showMusicLibraryModal, setShowMusicLibraryModal] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [weatherSceneSearch, setWeatherSceneSearch] = useState('');
  const [activeWeatherArtDirection, setActiveWeatherArtDirection] = useState('all');
  const settingsTriggerRef = useRef(null);

  const closeSettings = useCallback(() => {
    setShowSettings(false);
    setSettingsView('main');
  }, [setShowSettings, setSettingsView]);

  const toggleSettings = () => {
    if (showSettings) closeSettings();
    else setShowSettings(true);
  };

  const player = useHeaderMusicPlayer({
    AMBIENT_SOUNDS,
    customMusicFiles,
    musicSelections,
    ambientSound,
    setAmbientSound,
    ambientVolume,
    ambientAudioRef,
    startAmbient,
    stopAmbient,
    getSoundFile,
    ensureCustomMusicUrl,
    getCustomMusicUrl,
    resolveMusicSelectionUrl,
    releaseMusicSelectionUrl,
  });
  const { audioRef, handleSongEnd, clearCurrentPlaybackSelection } = player;
  useAssistantToolGroup('music', buildMusicTools, { player, customMusicFiles, musicSelections, ambientSound });

  const { design, label } = useDesign();
  const iconProps = { size: 19, strokeWidth: 1.75, 'aria-hidden': true };
  const headerActions = {
    cleanMode: { label: label('action.cleanMode'), icon: cleanMode ? <ScanEye {...iconProps} /> : <Focus {...iconProps} />, onClick: toggleCleanMode, pressed: !!cleanMode },
    achievements: { label: label('action.achievements'), icon: <Trophy {...iconProps} />, onClick: onShowAchievements },
    worldClocks: { label: label('action.worldClocks'), icon: <Earth {...iconProps} />, onClick: onShowWorldClocks },
    support: { label: label('action.support'), shortLabel: label('action.supportShort'), icon: <Heart {...iconProps} />, onClick: () => setShowSupportModal(true), featured: true },
    settings: { label: label('action.settings'), icon: <SlidersHorizontal {...iconProps} />, onClick: toggleSettings, hasPopup: 'dialog', expanded: !!showSettings, triggerRef: settingsTriggerRef },
  };
  // Clean mode keeps only the toggle (and support) reachable
  const availableActionIds = cleanMode ? ['cleanMode', 'support'] : ['cleanMode', 'achievements', 'support'];
  // Support is featured: always shown as a highlighted button instead of hiding in "More"
  const layout = getHeaderActionLayout(design, availableActionIds);
  const featured = [...layout.inline, ...layout.overflow].filter((id) => headerActions[id].featured);
  const inline = layout.inline.filter((id) => !featured.includes(id));
  const overflow = layout.overflow.filter((id) => !featured.includes(id));
  if (!cleanMode) inline.push('worldClocks');

  const openFromSettings = (openDialog) => {
    closeSettings();
    openDialog();
  };

  return (
    <>
    {showMusicLibraryModal && (
      <MusicLibraryDialog
        theme={theme}
        getTextOpacity={getTextOpacity}
        onClose={() => setShowMusicLibraryModal(false)}
        ambientSound={ambientSound}
        clearCurrentPlaybackSelection={clearCurrentPlaybackSelection}
        customMusicFiles={customMusicFiles}
        musicSelections={musicSelections}
        musicSources={musicSources}
        musicSourceStatuses={musicSourceStatuses}
        availableMusicAssets={availableMusicAssets}
        uploadCustomMusic={uploadCustomMusic}
        addRemoteMusicSource={addRemoteMusicSource}
        addLocalMusicSource={addLocalMusicSource}
        deleteMusicSource={deleteMusicSource}
        refreshMusicLibrary={refreshMusicLibrary}
        addMusicSelection={addMusicSelection}
        removeMusicSelection={removeMusicSelection}
        reorderMusicSelection={reorderMusicSelection}
        getMusicSelectionStatus={getMusicSelectionStatus}
        supportsLocalMusicFolders={supportsLocalMusicFolders}
      />
    )}
    <SupportModal
      isOpen={showSupportModal}
      onClose={() => setShowSupportModal(false)}
      theme={theme}
      getTextOpacity={getTextOpacity}
    />
    <div className="ff-header app-header">
      <h1 className="ff-header__title app-header-title">{design.content.appTitle}</h1>

      <div style={{ position: 'relative', marginLeft: 'auto' }}>
        <HeaderActions
          actions={headerActions}
          featured={featured}
          inline={inline}
          overflow={overflow}
          moreLabel={label('action.more')}
          trailingAction={cleanMode ? undefined : headerActions.settings}
        />

          {/* Settings Dropdown */}
          {showSettings && (
            <SettingsMenu
              settingsView={settingsView}
              triggerRef={settingsTriggerRef}
              onClose={closeSettings}
            >
              {settingsView === 'main' && (
                <SettingsMainMenu
                  theme={theme}
                  setSettingsView={setSettingsView}
                  alarmVolume={alarmVolume}
                  breakReminderSettings={breakReminderSettings}
                  onShowInfo={() => openFromSettings(onShowInfo)}
                  onShowFeedback={() => openFromSettings(onShowFeedback)}
                />
              )}

              {settingsView === 'assistant' && (
                <AssistantSettingsView theme={theme} setSettingsView={setSettingsView} />
              )}

              {settingsView === 'design' && (
                <DesignSettingsView theme={theme} setSettingsView={setSettingsView} />
              )}

              {settingsView === 'data' && (
                <DataSettingsView theme={theme} getTextOpacity={getTextOpacity} setSettingsView={setSettingsView} />
              )}

              {settingsView === 'themes' && (
                <ThemesSettingsView
                  theme={theme}
                  themes={themes}
                  setTheme={setTheme}
                  getTextOpacity={getTextOpacity}
                  onCloseSettings={closeSettings}
                  setSettingsView={setSettingsView}
                  setEditingTheme={setEditingTheme}
                  setShowColorPicker={setShowColorPicker}
                  customBorderRadius={customBorderRadius}
                  onOpenOpacityModal={() => setShowOpacityModal(true)}
                  onOpenBorderRadiusModal={() => setShowBorderRadiusModal(true)}
                />
              )}

              {settingsView === 'weather' && (
                <WeatherSettingsView
                  theme={theme}
                  getTextOpacity={getTextOpacity}
                  setSettingsView={setSettingsView}
                  weatherEffect={weatherEffect}
                  setWeatherEffect={setWeatherEffect}
                  weatherEffectFavorites={weatherEffectFavorites}
                  setWeatherEffectFavorites={setWeatherEffectFavorites}
                  setEditingWeather={setEditingWeather}
                  weatherSceneSearch={weatherSceneSearch}
                  setWeatherSceneSearch={setWeatherSceneSearch}
                  activeWeatherArtDirection={activeWeatherArtDirection}
                  setActiveWeatherArtDirection={setActiveWeatherArtDirection}
                />
              )}

              {settingsView === 'sound' && (
                <SoundSettingsView
                  theme={theme}
                  getTextOpacity={getTextOpacity}
                  setSettingsView={setSettingsView}
                  alarmVolume={alarmVolume}
                  setAlarmVolume={setAlarmVolume}
                  AMBIENT_SOUNDS={AMBIENT_SOUNDS}
                  ambientSound={ambientSound}
                  setAmbientSound={setAmbientSound}
                  customMusicFiles={customMusicFiles}
                  musicSelections={musicSelections}
                  getMusicSelectionStatus={getMusicSelectionStatus}
                  deleteCustomMusic={deleteCustomMusic}
                  renameCustomMusic={renameCustomMusic}
                  getCustomMusicUrl={getCustomMusicUrl}
                  onOpenMusicLibrary={() => setShowMusicLibraryModal(true)}
                  player={player}
                />
              )}

              {/* Background Images Settings */}
              {settingsView === 'backgroundImages' && (
                <BackgroundImagesPanel
                  theme={theme}
                  getTextOpacity={getTextOpacity}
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
                  onBack={() => setSettingsView('main')}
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
                  refreshRemoteBackgroundVideos={refreshRemoteBackgroundVideos}
                  videoLoopFade={videoLoopFade}
                  setVideoLoopFade={setVideoLoopFade}
                  videoAudioEnabled={videoAudioEnabled}
                  setVideoAudioEnabled={setVideoAudioEnabled}
                />
              )}

              {settingsView === 'breakReminders' && (
                <BreakRemindersSettingsView
                  theme={theme}
                  getTextOpacity={getTextOpacity}
                  setSettingsView={setSettingsView}
                  breakReminderSettings={breakReminderSettings}
                  updateBreakReminderSettings={updateBreakReminderSettings}
                  toggleBreakReminders={toggleBreakReminders}
                  toggleBreakReminder={toggleBreakReminder}
                  setBreakReminderInterval={setBreakReminderInterval}
                  notificationsGranted={notificationsGranted}
                  requestNotificationPermission={requestNotificationPermission}
                  BREAK_REMINDERS={BREAK_REMINDERS}
                />
              )}

              {settingsView === 'timerVisualization' && (
                <TimerVisualizationSettingsView
                  theme={theme}
                  getTextOpacity={getTextOpacity}
                  setSettingsView={setSettingsView}
                  timerVisualization={timerVisualization}
                  setTimerVisualization={setTimerVisualization}
                />
              )}
            </SettingsMenu>
          )}
      </div>

      {/* Opacity Modal */}
      {showOpacityModal && (
        <OpacityModal
          theme={theme}
          getTextOpacity={getTextOpacity}
          themeOpacity={themeOpacity}
          setThemeOpacity={setThemeOpacity}
          onClose={() => setShowOpacityModal(false)}
        />
      )}

      {/* Border Radius Modal */}
      {showBorderRadiusModal && (
        <BorderRadiusModal
          theme={theme}
          getTextOpacity={getTextOpacity}
          customBorderRadius={customBorderRadius}
          setCustomBorderRadius={setCustomBorderRadius}
          onClose={() => setShowBorderRadiusModal(false)}
        />
      )}
    </div>

    <audio
      ref={audioRef}
      data-testid="header-audio-player"
      onEnded={handleSongEnd}
      preload="auto"
      playsInline
      style={{ display: 'none' }}
    />

    {/* Music Mini-Player — floating bar at bottom while a track remains selected */}
    <MusicMiniPlayer
      theme={theme}
      ambientSound={ambientSound}
      ambientVolume={ambientVolume}
      setAmbientVolume={setAmbientVolume}
      player={player}
    />
    </>
  );
};

export default Header;