import React, { useState } from 'react';
import { Info, Award, Lightbulb, Settings, Globe, Eye, EyeOff } from 'lucide-react';
import BackgroundImagesPanel from './panels/BackgroundImagesPanel';
import SettingsMenu from './header/SettingsMenu';
import SettingsMainMenu from './header/SettingsMainMenu';
import DataSettingsView from './header/DataSettingsView';
import ThemesSettingsView from './header/ThemesSettingsView';
import WeatherSettingsView from './header/WeatherSettingsView';
import SoundSettingsView from './header/SoundSettingsView';
import BreakRemindersSettingsView from './header/BreakRemindersSettingsView';
import TimerVisualizationSettingsView from './header/TimerVisualizationSettingsView';
import { HeaderIconButton } from './header/headerShared';
import useHeaderMusicPlayer from './header/useHeaderMusicPlayer';
import MusicMiniPlayer from './header/MusicMiniPlayer';
import MusicLibraryDialog from './header/MusicLibraryDialog';
import SupportModal from './header/SupportModal';
import OpacityModal from './header/OpacityModal';
import BorderRadiusModal from './header/BorderRadiusModal';

const Header = ({
  theme,
  themeOpacity,
  setThemeOpacity,
  onShowInfo,
  onShowAchievements,
  onShowFeedback,
  onShowSettings,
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
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '20px 0 16px',
      position: 'relative',
      background: 'transparent',
      zIndex: 100
    }}>
      {/* App Name */}
      <h1 style={{
        margin: 0,
        fontSize: 24,
        fontWeight: 600,
        color: theme.text,
        fontFamily: "'Courier New', 'Courier', monospace",
        letterSpacing: '0.05em'
      }}>
        Focus & Fit
      </h1>

      {/* Icon Buttons */}
      <div style={{ display: 'flex', gap: 0, alignItems: 'center' }}>

        {/* Clean Mode Toggle — always visible */}
        <button
          onClick={toggleCleanMode}
          style={{
            border: 'none',
            borderRadius: theme.borderRadius,
            padding: 10,
            background: cleanMode ? `${theme.accent}30` : 'transparent',
            color: cleanMode ? theme.accent : getTextOpacity(theme, 0.5),
            cursor: 'pointer',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          title={cleanMode ? 'Exit Clean Mode' : 'Clean Mode (hide UI)'}
          aria-label="Clean Mode (hide UI)"
          aria-pressed={!!cleanMode}
        >
          {cleanMode ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>

        <button
          onClick={() => setShowSupportModal(true)}
          style={{
            border: 'none',
            borderRadius: theme.borderRadius,
            padding: 10,
            background: 'transparent',
            color: '#f59e0b',
            cursor: 'pointer',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 17,
            lineHeight: 1,
          }}
          onMouseEnter={(e) => {
            e.target.style.background = 'rgba(245,158,11,0.18)';
            e.target.style.transform = 'scale(1.05)';
          }}
          onMouseLeave={(e) => {
            e.target.style.background = 'transparent';
            e.target.style.transform = 'scale(1)';
          }}
          title="Support developers"
          aria-label="Support developers"
        >
          <span role="img" aria-hidden="true">🍺</span>
        </button>

        {/* All other icons hidden in clean mode */}
        {!cleanMode && (<>
        <HeaderIconButton theme={theme} onClick={onShowInfo} title="App Features">
          <Info size={18} />
        </HeaderIconButton>

        <HeaderIconButton theme={theme} onClick={onShowAchievements} title="Achievements">
          <Award size={18} />
        </HeaderIconButton>

        <HeaderIconButton theme={theme} onClick={onShowFeedback} title="Send Feedback">
          <Lightbulb size={18} />
        </HeaderIconButton>

        <HeaderIconButton theme={theme} onClick={onShowWorldClocks} title="World Clocks">
          <Globe size={18} />
        </HeaderIconButton>

        <div style={{ position: 'relative' }}>
          <HeaderIconButton theme={theme} onClick={onShowSettings} title="Settings" aria-haspopup="dialog" aria-expanded={!!showSettings}>
            <Settings size={18} />
          </HeaderIconButton>

          {/* Settings Dropdown */}
          {showSettings && (
            <SettingsMenu
              theme={theme}
              settingsView={settingsView}
              setShowSettings={setShowSettings}
              setSettingsView={setSettingsView}
            >
              {settingsView === 'main' && (
                <SettingsMainMenu
                  theme={theme}
                  setSettingsView={setSettingsView}
                  alarmVolume={alarmVolume}
                  breakReminderSettings={breakReminderSettings}
                />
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
                  onShowSettings={onShowSettings}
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
        </>)}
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