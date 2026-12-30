import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Header from '../components/Header';
import { ModalProvider } from '../context/ModalContext';

const theme = {
  card: '#111827',
  text: '#f9fafb',
  accent: '#22c55e',
  borderRadius: 12,
};

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

function createProps(overrides = {}) {
  return {
    theme,
    themeOpacity: 1,
    setThemeOpacity: vi.fn(),
    onShowInfo: vi.fn(),
    onShowAchievements: vi.fn(),
    onShowFeedback: vi.fn(),
    onShowSettings: vi.fn(),
    onShowWorldClocks: vi.fn(),
    showSettings: true,
    setShowSettings: vi.fn(),
    settingsView: 'sound',
    setSettingsView: vi.fn(),
    cleanMode: false,
    toggleCleanMode: vi.fn(),
    themes: [],
    setTheme: vi.fn(),
    setEditingTheme: vi.fn(),
    setShowColorPicker: vi.fn(),
    alarmVolume: 0.5,
    setAlarmVolume: vi.fn(),
    ambientVolume: 0.3,
    setAmbientVolume: vi.fn(),
    getTextOpacity: (_theme, opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
    weatherEffect: 'none',
    setWeatherEffect: vi.fn(),
    weatherEffectFavorites: [],
    setWeatherEffectFavorites: vi.fn(),
    SCENES: [],
    AMBIENT_SOUNDS: [{ name: 'None' }],
    ambientSound: 'None',
    setAmbientSound: vi.fn(),
    setEditingWeather: vi.fn(),
    customMusicFiles: [],
    musicSelections: [],
    musicSources: [],
    musicSourceStatuses: [],
    availableMusicAssets: [],
    addRemoteMusicSource: vi.fn(),
    addLocalMusicSource: vi.fn(),
    deleteMusicSource: vi.fn(),
    refreshMusicLibrary: vi.fn(),
    addMusicSelection: vi.fn(),
    removeMusicSelection: vi.fn(),
    reorderMusicSelection: vi.fn(),
    resolveMusicSelectionUrl: vi.fn(),
    releaseMusicSelectionUrl: vi.fn(),
    getMusicSelectionStatus: vi.fn(() => 'ready'),
    supportsLocalMusicFolders: true,
    uploadCustomMusic: vi.fn(),
    deleteCustomMusic: vi.fn(),
    getCustomMusicUrl: vi.fn(),
    ensureCustomMusicUrl: vi.fn(),
    getSoundFile: vi.fn(),
    renameCustomMusic: vi.fn(),
    startAmbient: vi.fn(),
    stopAmbient: vi.fn(),
    ambientAudioRef: { current: null },
    selectedBackgroundId: null,
    setSelectedBackgroundId: vi.fn(),
    getAllBackgroundImages: vi.fn(() => []),
    getBackgroundImageUrl: vi.fn(),
    releaseBackgroundImageUrl: vi.fn(),
    uploadBackgroundImage: vi.fn(),
    deleteBackgroundImage: vi.fn(),
    remoteBackgroundImageSources: [],
    remoteBackgroundImageSourceStatuses: [],
    addRemoteBackgroundImageSource: vi.fn(),
    deleteRemoteBackgroundImageSource: vi.fn(),
    refreshRemoteBackgroundImages: vi.fn(),
    slideSets: [],
    activeSlideSetId: null,
    createSlideSet: vi.fn(),
    deleteSlideSet: vi.fn(),
    renameSlideSet: vi.fn(),
    setSlideInterval: vi.fn(),
    setSlideTransition: vi.fn(),
    addImageToSet: vi.fn(),
    addVideoToSet: vi.fn(),
    removeImageFromSet: vi.fn(),
    removeMediaItemFromSet: vi.fn(),
    setActiveSlideSetId: vi.fn(),
    selectedVideoId: null,
    setSelectedVideoId: vi.fn(),
    getAllBackgroundVideos: vi.fn(() => []),
    getBackgroundVideoUrl: vi.fn(),
    releaseBackgroundVideoUrl: vi.fn(),
    uploadBackgroundVideo: vi.fn(),
    deleteBackgroundVideo: vi.fn(),
    remoteBackgroundVideoSources: [],
    remoteBackgroundVideoSourceStatuses: [],
    addRemoteBackgroundVideoSource: vi.fn(),
    deleteRemoteBackgroundVideoSource: vi.fn(),
    refreshRemoteBackgroundVideos: vi.fn(),
    breakReminderSettings: { enabled: false, suppressDuringTimer: false },
    updateBreakReminderSettings: vi.fn(),
    toggleBreakReminders: vi.fn(),
    toggleBreakReminder: vi.fn(),
    setBreakReminderInterval: vi.fn(),
    notificationsGranted: false,
    requestNotificationPermission: vi.fn(),
    BREAK_REMINDERS: [],
    timerVisualization: 'ring',
    setTimerVisualization: vi.fn(),
    customBorderRadius: 12,
    setCustomBorderRadius: vi.fn(),
    ...overrides,
  };
}

function renderHeader(overrides = {}) {
  const props = createProps(overrides);

  return render(
    <ModalProvider theme={theme}>
      <Header {...props} />
    </ModalProvider>
  );
}

test('keeps the playback audio element mounted after closing settings', () => {
  const { rerender } = renderHeader();

  expect(screen.getByTestId('header-audio-player')).toBeInTheDocument();

  rerender(
    <ModalProvider theme={theme}>
      <Header {...createProps({ showSettings: false, settingsView: 'main' })} />
    </ModalProvider>
  );

  expect(screen.getByTestId('header-audio-player')).toBeInTheDocument();
});

test('keeps library playback active after closing the settings panel', async () => {
  const playSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  const pauseSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const resolveMusicSelectionUrl = vi.fn().mockResolvedValue('blob:local-track');
  const selection = {
    selectionId: 'sel-1',
    sourceId: 'local-source',
    sourceType: 'local-folder',
    name: 'Local Loop',
  };

  const { rerender } = renderHeader({
    ambientSound: 'library_sel-1',
    musicSelections: [selection],
    resolveMusicSelectionUrl,
  });

  fireEvent.click(screen.getByTitle('Play music'));

  await waitFor(() => expect(resolveMusicSelectionUrl).toHaveBeenCalledWith('sel-1'));
  await waitFor(() => expect(playSpy).toHaveBeenCalled());

  const pauseCallsBeforeClose = pauseSpy.mock.calls.length;

  rerender(
    <ModalProvider theme={theme}>
      <Header
        {...createProps({
          showSettings: false,
          settingsView: 'main',
          ambientSound: 'library_sel-1',
          musicSelections: [selection],
          resolveMusicSelectionUrl,
        })}
      />
    </ModalProvider>
  );

  const audioElement = screen.getByTestId('header-audio-player');
  expect(audioElement).toBeInTheDocument();
  expect(audioElement.src).toContain('blob:local-track');
  expect(pauseSpy).toHaveBeenCalledTimes(pauseCallsBeforeClose);
  expect(screen.getByText('Local Loop')).toBeInTheDocument();

  playSpy.mockRestore();
  pauseSpy.mockRestore();
});

test('opens the music modal from the sound panel upload icon', () => {
  renderHeader();

  fireEvent.click(screen.getByRole('button', { name: /open music uploads/i }));

  expect(screen.getByText('Music Library')).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /library/i })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /connections/i })).toBeInTheDocument();
});

test('shows uploaded tracks and library selections in one combined music section', () => {
  renderHeader({
    customMusicFiles: [{ id: 'custom-1', name: 'Uploaded Breeze' }],
    musicSelections: [{
      selectionId: 'sel-1',
      sourceId: 'remote-1',
      sourceType: 'remote',
      name: 'Cloud Loop',
    }],
  });

  expect(screen.getByText('Library music')).toBeInTheDocument();
  expect(screen.queryByText('Saved music queue')).not.toBeInTheDocument();
  expect(screen.queryByText('Uploaded tracks')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /cloud loop/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /uploaded breeze/i })).toBeInTheDocument();
});

test('starts playback immediately when selecting a different uploaded track', async () => {
  const playSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  const pauseSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const ensureCustomMusicUrl = vi.fn().mockResolvedValue('blob:uploaded-track');

  renderHeader({
    customMusicFiles: [{ id: 'custom-1', name: 'Uploaded Breeze' }],
    ensureCustomMusicUrl,
  });

  fireEvent.click(screen.getByRole('button', { name: /uploaded breeze/i }));

  await waitFor(() => expect(ensureCustomMusicUrl).toHaveBeenCalledWith('custom-1'));
  await waitFor(() => expect(playSpy).toHaveBeenCalled());

  playSpy.mockRestore();
  pauseSpy.mockRestore();
});

test('hides the bottom player for a remembered track until playback starts', async () => {
  const playSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());

  renderHeader({
    ambientSound: 'custom_custom-1',
    customMusicFiles: [{ id: 'custom-1', name: 'Remembered Track' }],
    ensureCustomMusicUrl: vi.fn().mockResolvedValue('blob:remembered-track'),
  });

  expect(screen.queryByRole('region', { name: 'Music player' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByTitle('Play music'));

  expect(await screen.findByRole('region', { name: 'Music player' })).toBeInTheDocument();

  playSpy.mockRestore();
});

test('resumes the current track from the paused position instead of restarting', async () => {
  const playSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  const pauseSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const ensureCustomMusicUrl = vi.fn().mockResolvedValue('blob:resume-track');

  renderHeader({
    ambientSound: 'custom_custom-1',
    customMusicFiles: [{ id: 'custom-1', name: 'Resume Track' }],
    ensureCustomMusicUrl,
  });

  fireEvent.click(screen.getByTitle('Play music'));

  await waitFor(() => expect(playSpy).toHaveBeenCalledTimes(1));
  expect(await screen.findByTitle('Pause music')).toBeInTheDocument();

  const audioElement = screen.getByTestId('header-audio-player');
  audioElement.currentTime = 37;

  fireEvent.click(screen.getByTitle('Pause music'));
  expect(pauseSpy).toHaveBeenCalled();

  fireEvent.click(screen.getByTitle('Play music'));

  await waitFor(() => expect(playSpy).toHaveBeenCalledTimes(2));
  expect(audioElement.currentTime).toBe(37);
  expect(ensureCustomMusicUrl).toHaveBeenCalledTimes(1);

  playSpy.mockRestore();
  pauseSpy.mockRestore();
});

test('stopping music keeps the bottom player visible until it is closed', async () => {
  const playSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  const pauseSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const ensureCustomMusicUrl = vi.fn().mockResolvedValue('blob:stop-track');
  const setAmbientSound = vi.fn();

  renderHeader({
    ambientSound: 'custom_custom-1',
    customMusicFiles: [{ id: 'custom-1', name: 'Stop Track' }],
    ensureCustomMusicUrl,
    setAmbientSound,
  });

  fireEvent.click(screen.getByTitle('Play music'));

  await waitFor(() => expect(playSpy).toHaveBeenCalled());
  setAmbientSound.mockClear();

  const audioElement = screen.getByTestId('header-audio-player');
  audioElement.currentTime = 21;

  fireEvent.click(screen.getAllByTitle('Stop music')[0]);

  expect(audioElement.currentTime).toBe(0);
  expect(screen.getByTitle('Close player')).toBeInTheDocument();
  expect(setAmbientSound).not.toHaveBeenCalled();

  fireEvent.click(screen.getByTitle('Close player'));

  expect(setAmbientSound).toHaveBeenCalledWith('None');

  playSpy.mockRestore();
  pauseSpy.mockRestore();
});

test('reveals and updates the bottom player volume control on hover', async () => {
  const playSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  const pauseSpy = vi.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const ensureCustomMusicUrl = vi.fn().mockResolvedValue('blob:volume-track');
  const setAmbientVolume = vi.fn();

  renderHeader({
    ambientSound: 'custom_custom-1',
    customMusicFiles: [{ id: 'custom-1', name: 'Volume Track' }],
    ensureCustomMusicUrl,
    setAmbientVolume,
    ambientVolume: 0.3,
  });

  fireEvent.click(screen.getByTitle('Play music'));

  await waitFor(() => expect(playSpy).toHaveBeenCalled());
  const musicVolumeButton = await screen.findByTitle('Music volume');

  fireEvent.mouseEnter(musicVolumeButton);

  expect(screen.getByLabelText('Music volume')).toBeInTheDocument();
  expect(screen.getByText('30%')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Music volume'), { target: { value: '0.65' } });
  expect(setAmbientVolume).toHaveBeenCalledWith(0.65);

  playSpy.mockRestore();
  pauseSpy.mockRestore();
});

test('shows favorite scenes first and toggles favorites from the weather picker', () => {
  const setWeatherEffectFavorites = vi.fn();

  renderHeader({
    settingsView: 'weather',
    weatherEffectFavorites: ['matrix'],
    setWeatherEffectFavorites,
  });

  expect(screen.getByText('Favorites')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /remove matrix from favorite scenes/i }));

  expect(setWeatherEffectFavorites).toHaveBeenCalledTimes(1);
  const updateFavorites = setWeatherEffectFavorites.mock.calls[0][0];
  expect(updateFavorites(['matrix', 'mist'])).toEqual(['mist']);
});

test('filters weather scenes with search and exposes a no-results state', () => {
  renderHeader({ settingsView: 'weather' });

  fireEvent.change(screen.getByLabelText('Search scenes'), { target: { value: 'neon grid' } });

  expect(screen.getByText('Neon Grid')).toBeInTheDocument();
  expect(screen.queryByText('Matrix')).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Search scenes'), { target: { value: 'zzzz' } });

  expect(screen.getByText('No scenes match this search.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getByLabelText('Search scenes')).toHaveValue('');
});

test('filters weather scenes by art direction chips', () => {
  renderHeader({ settingsView: 'weather' });

  fireEvent.click(screen.getByRole('button', { name: 'Filter scenes by Gallery' }));

  expect(screen.getByText('Watercolor Bloom')).toBeInTheDocument();
  expect(screen.queryByText('Rain')).not.toBeInTheDocument();
});
test('keeps the weather search when the weather view is closed and reopened', () => {
  const props = createProps({ settingsView: 'weather' });
  const { rerender } = render(
    <ModalProvider theme={theme}>
      <Header {...props} />
    </ModalProvider>
  );

  fireEvent.change(screen.getByLabelText('Search scenes'), { target: { value: 'neon grid' } });

  rerender(
    <ModalProvider theme={theme}>
      <Header {...props} settingsView="sound" />
    </ModalProvider>
  );
  rerender(
    <ModalProvider theme={theme}>
      <Header {...props} settingsView="weather" />
    </ModalProvider>
  );

  expect(screen.getByLabelText('Search scenes')).toHaveValue('neon grid');
});
