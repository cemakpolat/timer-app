import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BackgroundImagesPanel from '../components/panels/BackgroundImagesPanel';

describe('BackgroundImagesPanel', () => {
  const createProps = (overrides = {}) => ({
    theme: {
      accent: '#3b82f6',
      text: '#ffffff',
      borderRadius: 8,
    },
    getTextOpacity: (_theme, opacity) => `rgba(255,255,255,${opacity})`,
    selectedBackgroundId: 'image-1',
    setSelectedBackgroundId: vi.fn(),
    getAllBackgroundImages: vi.fn(() => [
      { id: 'None', name: 'None' },
      { id: 'image-1', name: 'Focus Background', isBuiltIn: false },
    ]),
    getBackgroundImageUrl: vi.fn().mockResolvedValue(null),
    uploadBackgroundImage: vi.fn(),
    deleteBackgroundImage: vi.fn(),
    remoteBackgroundImageSources: [],
    remoteBackgroundImageSourceStatuses: [],
    addRemoteBackgroundImageSource: vi.fn(),
    deleteRemoteBackgroundImageSource: vi.fn(),
    refreshRemoteBackgroundImages: vi.fn(),
    onBack: vi.fn(),
    slideSets: [],
    activeSlideSetId: 'slide-set-1',
    createSlideSet: vi.fn(),
    deleteSlideSet: vi.fn(),
    renameSlideSet: vi.fn(),
    setSlideInterval: vi.fn(),
    setSlideTransition: vi.fn(),
    addImageToSet: vi.fn(),
    removeImageFromSet: vi.fn(),
    setActiveSlideSetId: vi.fn(),
    selectedVideoId: 'None',
    setSelectedVideoId: vi.fn(),
    getAllBackgroundVideos: vi.fn(() => []),
    getBackgroundVideoUrl: vi.fn(),
    uploadBackgroundVideo: vi.fn().mockResolvedValue({ id: 'video-1', name: 'Focus Video' }),
    deleteBackgroundVideo: vi.fn(),
    remoteBackgroundVideoSources: [],
    remoteBackgroundVideoSourceStatuses: [],
    addRemoteBackgroundVideoSource: vi.fn(),
    addLocalVideoSource: vi.fn(),
    deleteRemoteBackgroundVideoSource: vi.fn(),
    refreshRemoteBackgroundVideos: vi.fn(),
    videoAudioEnabled: false,
    setVideoAudioEnabled: vi.fn(),
    ...overrides,
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('uploading a video clears image and slideshow selections before activating the video', async () => {
    const props = createProps();
    render(<BackgroundImagesPanel {...props} />);

    fireEvent.click(screen.getByRole('tab', { name: /video/i }));

    fireEvent.click(screen.getByRole('button', { name: /open video uploads/i }));

    const fileInput = screen.getByLabelText(/video file to upload/i, { selector: 'input' });

    const file = new File(['video-bytes'], 'focus.mp4', { type: 'video/mp4' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(props.uploadBackgroundVideo).toHaveBeenCalledWith(file);
    });

    expect(props.setSelectedBackgroundId).toHaveBeenCalledWith('None');
    expect(props.setActiveSlideSetId).toHaveBeenCalledWith(null);
    expect(props.setSelectedVideoId).toHaveBeenCalledWith('video-1');
  });

  test('shows a local video folder button when local folders are supported', () => {
    const props = createProps();
    render(<BackgroundImagesPanel {...props} />);

    fireEvent.click(screen.getByRole('tab', { name: /video/i }));

    expect(screen.getByRole('button', { name: /open local video folder/i })).toBeInTheDocument();
  });

  test('lets the user toggle background video audio', () => {
    const setVideoAudioEnabled = vi.fn();
    const props = createProps({
      selectedVideoId: 'video-1',
      getAllBackgroundVideos: vi.fn(() => [
        { id: 'None', name: 'None' },
        { id: 'video-1', name: 'Focus Video', isBuiltIn: false, size: 0 },
      ]),
      setVideoAudioEnabled,
    });

    render(<BackgroundImagesPanel {...props} />);

    fireEvent.click(screen.getByRole('tab', { name: /video/i }));

    const audioToggle = screen.getByRole('switch', { name: /background video audio/i });
    expect(audioToggle).not.toBeChecked();

    fireEvent.click(audioToggle);

    expect(setVideoAudioEnabled).toHaveBeenCalledWith(true);
  });

  test('renders a featured preview and thumbnail gallery for background images', async () => {
    const props = createProps({
      getAllBackgroundImages: vi.fn(() => [
        { id: 'None', name: 'None' },
        { id: 'image-1', name: 'Focus Background', isBuiltIn: false },
        { id: 'image-2', name: 'Scenic Wallpaper', isBuiltIn: false },
      ]),
      getBackgroundImageUrl: vi.fn(async (id) => `https://example.com/${id}.jpg`),
    });

    render(<BackgroundImagesPanel {...props} />);

    expect(await screen.findByAltText('Focus Background preview')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Focus Background/ })).toHaveAttribute('aria-pressed');
    expect(screen.getByRole('button', { name: /^Scenic Wallpaper/ })).toBeInTheDocument();
  });
});