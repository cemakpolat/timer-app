import React, { useState, useEffect } from 'react';
import { Database, Image as ImageIcon, ImageOff, Plus, Trash, Images, Film } from 'lucide-react';
import SlideSetPanel from './SlideSetPanel';
import BackgroundVideosPanel from './BackgroundVideosPanel';
import MediaUploadsModal from '../shared/MediaUploadsModal';
import { saveLocalMediaSourceHandle, supportsLocalMediaLibrary } from '../../services/localMediaLibraryService';
import { createLocalFolderSource } from '../../services/remoteMediaSourcesService';
import { handleTabListKeyDown, tabPanelProps, tabProps } from '../shared/tabs';
import { SettingsBackButton } from '../header/headerShared';
import { Button } from '../ui';
import '../../styles/ff-views.css';

function getOriginCopy(item = {}) {
  if (item.isBuiltIn || item.id === 'None') {
    return null;
  }

  if (item.isLocal) {
    return { label: 'Folder', tone: 'local' };
  }

  if (item.isRemote) {
    return { label: 'Cloud', tone: 'remote' };
  }

  return null;
}

function getStorageCopy(item = {}) {
  if (item.isBuiltIn || item.id === 'None') {
    return null;
  }

  const stored = !item.isRemote && !item.isLocal;

  return {
    stored,
    title: stored
      ? 'Stored in browser storage'
      : item.isLocal
        ? 'Not stored in browser storage · local folder'
        : 'Not stored in browser storage · remote source',
  };
}

/**
 * BackgroundImagesPanel Component
 * 
 * Allows users to:
 * - View and select from built-in background images
 * - Upload custom background images
 * - Delete custom background images
 * - Preview selected image with full name
 * 
 * Props:
 * - theme: Current theme object
 * - getTextOpacity: Function to get text opacity
 * - selectedBackgroundId: Currently selected background image id
 * - setSelectedBackgroundId: Callback to update selected background
 * - getAllBackgroundImages: Function to get all available backgrounds
 * - getBackgroundImageUrl: Function to get URL for a background image
 * - uploadBackgroundImage: Function to upload a new background image
 * - deleteBackgroundImage: Function to delete a background image
 * - addRemoteBackgroundImageSource: Function to add a remote image source
 * - deleteRemoteBackgroundImageSource: Function to delete a remote image source
 * - onBack: Callback to go back to settings main view
 */
export default function BackgroundImagesPanel({
  theme,
  getTextOpacity,
  selectedBackgroundId,
  setSelectedBackgroundId,
  getAllBackgroundImages,
  getBackgroundImageUrl,
  releaseBackgroundImageUrl,
  uploadBackgroundImage,
  deleteBackgroundImage,
  remoteBackgroundImageSources = [],
  remoteBackgroundImageSourceStatuses = [],
  addRemoteBackgroundImageSource,
  deleteRemoteBackgroundImageSource,
  refreshRemoteBackgroundImages,
  onBack,
  // Slide set props (optional — panel degrades gracefully without them)
  slideSets = [],
  activeSlideSetId = null,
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
  // Video props
  selectedVideoId = 'None',
  setSelectedVideoId,
  getAllBackgroundVideos,
  getBackgroundVideoUrl,
  releaseBackgroundVideoUrl,
  uploadBackgroundVideo,
  deleteBackgroundVideo,
  remoteBackgroundVideoSources = [],
  remoteBackgroundVideoSourceStatuses = [],
  addRemoteBackgroundVideoSource,
  addLocalVideoSource,
  deleteRemoteBackgroundVideoSource,
  refreshRemoteBackgroundVideos,
  videoLoopFade,
  setVideoLoopFade,
  videoAudioEnabled = false,
  setVideoAudioEnabled,
}) {
  const [activeTab, setActiveTab] = useState('images');
  const [allImages, setAllImages] = useState([]);
  const [imageUrls, setImageUrls] = useState({});
  const [uploadModalAssetType, setUploadModalAssetType] = useState(null);
  const localFoldersSupported = supportsLocalMediaLibrary();

  // Load all images and their URLs
  useEffect(() => {
    let cancelled = false;
    const acquiredImageIds = [];

    const loadImages = async () => {
      const images = getAllBackgroundImages();

      // Preload URLs for visible images
      const urls = {};
      for (const img of images) {
        if (img.id !== 'None') {
          try {
            const url = await getBackgroundImageUrl(img.id);
            if (!url) {
              continue;
            }

            if (cancelled) {
              releaseBackgroundImageUrl?.(img.id);
              continue;
            }

            urls[img.id] = url;
            acquiredImageIds.push(img.id);
          } catch (e) {
            console.error(`Failed to load URL for ${img.id}:`, e);
          }
        }
      }

      if (cancelled) {
        return;
      }

      setAllImages(images);
      setImageUrls(urls);
    };

    loadImages();

    return () => {
      cancelled = true;
      acquiredImageIds.forEach((id) => {
        releaseBackgroundImageUrl?.(id);
      });
    };
  }, [getAllBackgroundImages, getBackgroundImageUrl, releaseBackgroundImageUrl, selectedBackgroundId]);

  const handleUpload = async (file) => {
    if (!file) return;

    try {
      await uploadBackgroundImage(file);
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: '✅ Background image uploaded successfully!', type: 'success', ttl: 3000 }
      }));
      // Reload images
      const images = getAllBackgroundImages();
      setAllImages(images);
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ Failed to upload image: ${error.message}`, type: 'error', ttl: 3000 }
      }));
    }
  };

  const handleDelete = async () => {
    if (selectedBackgroundId === 'None') {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Cannot delete None background', type: 'error', ttl: 3000 }
      }));
      return;
    }

    const selected = allImages.find(img => img.id === selectedBackgroundId);
    if (!selected || selected.isBuiltIn) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Cannot delete built-in background images', type: 'error', ttl: 3000 }
      }));
      return;
    }

    if (selected.isRemote) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Remove the remote source to remove this image.', type: 'error', ttl: 3000 }
      }));
      return;
    }

    try {
      await deleteBackgroundImage(selectedBackgroundId);
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: '✅ Background image deleted successfully!', type: 'success', ttl: 3000 }
      }));
      // Reload images
      const images = getAllBackgroundImages();
      setAllImages(images);
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ Failed to delete image: ${error.message}`, type: 'error', ttl: 3000 }
      }));
    }
  };

  const handleRefreshRemoteSources = async () => {
    if (typeof refreshRemoteBackgroundImages !== 'function') {
      return;
    }

    try {
      await refreshRemoteBackgroundImages();
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Remote image sources refreshed.', type: 'success', ttl: 2500 }
      }));
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ Failed to refresh remote sources: ${error.message}`, type: 'error', ttl: 3500 }
      }));
    }
  };

  const handleDeleteRemoteSource = async (sourceId) => {
    if (typeof deleteRemoteBackgroundImageSource !== 'function') {
      return;
    }

    try {
      await deleteRemoteBackgroundImageSource(sourceId);
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Remote image source removed.', type: 'success', ttl: 2500 }
      }));
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ Failed to remove source: ${error.message}`, type: 'error', ttl: 3500 }
      }));
    }
  };

  const handleUploadVideoFile = async (file) => {
    const newVideo = await uploadBackgroundVideo(file);
    handleSelectVideo(newVideo.id);
    return newVideo;
  };

  const connectLocalFolderSource = async (assetType) => {
    if (!localFoldersSupported || typeof window.showDirectoryPicker !== 'function') {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Local folders need a compatible browser with File System Access support.', type: 'error', ttl: 3500 }
      }));
      return;
    }

    try {
      const directoryHandle = await window.showDirectoryPicker();
      const source = createLocalFolderSource(directoryHandle, [assetType], {
        name: `${directoryHandle.name} ${assetType === 'video' ? 'videos' : 'images'}`,
      });

      await saveLocalMediaSourceHandle(source.directoryHandleKey || source.id, directoryHandle);
      if (assetType === 'video') {
        await addRemoteBackgroundVideoSource(source);
      } else {
        await addRemoteBackgroundImageSource(source);
      }

      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: {
          message: `Connected local ${assetType} folder: ${source.name}`,
          type: 'success',
          ttl: 3000,
        }
      }));
    } catch (error) {
      if (error?.name === 'AbortError') {
        return;
      }

      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: {
          message: `❌ Failed to connect local folder: ${error.message}`,
          type: 'error',
          ttl: 3500,
        }
      }));
    }
  };

  const handleConnectRemoteImageSource = async (sourceInput) => {
    try {
      const source = await addRemoteBackgroundImageSource(sourceInput);

      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: {
          message: `Connected remote image source: ${source.name}`,
          type: 'success',
          ttl: 3000,
        }
      }));
      return source;
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: {
          message: `❌ Failed to connect remote image source: ${error.message}`,
          type: 'error',
          ttl: 3500,
        }
      }));
      throw error;
    }
  };

  const handleConnectRemoteVideoSource = async (sourceInput) => {
    try {
      const source = await addRemoteBackgroundVideoSource(sourceInput);

      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: {
          message: `Connected remote video source: ${source.name}`,
          type: 'success',
          ttl: 3000,
        }
      }));
      return source;
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: {
          message: `❌ Failed to connect remote video source: ${error.message}`,
          type: 'error',
          ttl: 3500,
        }
      }));
      throw error;
    }
  };

  const handleRefreshRemoteVideoSources = async () => {
    if (typeof refreshRemoteBackgroundVideos !== 'function') {
      return;
    }

    try {
      await refreshRemoteBackgroundVideos();
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Remote video sources refreshed.', type: 'success', ttl: 2500 }
      }));
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ Failed to refresh remote video sources: ${error.message}`, type: 'error', ttl: 3500 }
      }));
    }
  };

  const handleDeleteRemoteVideoSource = async (sourceId) => {
    if (typeof deleteRemoteBackgroundVideoSource !== 'function') {
      return;
    }

    try {
      await deleteRemoteBackgroundVideoSource(sourceId);
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Remote video source removed.', type: 'success', ttl: 2500 }
      }));
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ Failed to remove video source: ${error.message}`, type: 'error', ttl: 3500 }
      }));
    }
  };

  const handleSelectBackground = (backgroundId) => {
    if (backgroundId && backgroundId !== 'None') {
      if (typeof setSelectedVideoId === 'function' && selectedVideoId !== 'None') {
        setSelectedVideoId('None');
      }

      if (typeof setActiveSlideSetId === 'function' && activeSlideSetId) {
        setActiveSlideSetId(null);
      }
    }

    if (typeof setSelectedBackgroundId === 'function') {
      setSelectedBackgroundId(backgroundId);
    }
  };

  const handleSelectVideo = (videoId) => {
    if (videoId && videoId !== 'None') {
      if (typeof setSelectedBackgroundId === 'function' && selectedBackgroundId !== 'None') {
        setSelectedBackgroundId('None');
      }

      if (typeof setActiveSlideSetId === 'function' && activeSlideSetId) {
        setActiveSlideSetId(null);
      }
    }

    if (typeof setSelectedVideoId === 'function') {
      setSelectedVideoId(videoId);
    }
  };

  const handleSelectSlideSet = (slideSetId) => {
    if (slideSetId) {
      if (typeof setSelectedVideoId === 'function' && selectedVideoId !== 'None') {
        setSelectedVideoId('None');
      }

      if (typeof setSelectedBackgroundId === 'function' && selectedBackgroundId !== 'None') {
        setSelectedBackgroundId('None');
      }
    }

    if (typeof setActiveSlideSetId === 'function') {
      setActiveSlideSetId(slideSetId);
    }
  };

  const isDeleteDisabled = selectedBackgroundId === 'None' || 
                          !allImages.find(img => img.id === selectedBackgroundId && !img.isBuiltIn && !img.isRemote);
  const featuredImage = allImages.find((image) => image.id === selectedBackgroundId && image.id !== 'None' && imageUrls[image.id])
    || allImages.find((image) => image.id !== 'None' && imageUrls[image.id])
    || null;
  const storedImages = allImages
    .filter((image) => image.id !== 'None' && !image.isBuiltIn && !image.isRemote && !image.isLocal)
    .map((image) => ({ ...image, isStored: true }));
  const storedVideos = (getAllBackgroundVideos ? getAllBackgroundVideos() : [])
    .filter((video) => video.id !== 'None' && !video.isRemote && !video.isLocal)
    .map((video) => ({ ...video, isStored: true }));

  const tabClass = 'ff-view-tab';

  return (
    <div className="ff-view">
      {uploadModalAssetType && (
        <MediaUploadsModal
          theme={theme}
          getTextOpacity={getTextOpacity}
          assetType={uploadModalAssetType}
          onClose={() => setUploadModalAssetType(null)}
          uploadedItems={uploadModalAssetType === 'video' ? storedVideos : storedImages}
          onUploadFile={uploadModalAssetType === 'video' ? handleUploadVideoFile : handleUpload}
          sources={uploadModalAssetType === 'video' ? remoteBackgroundVideoSources : remoteBackgroundImageSources}
          sourceStatuses={uploadModalAssetType === 'video' ? remoteBackgroundVideoSourceStatuses : remoteBackgroundImageSourceStatuses}
          onAddRemoteSource={uploadModalAssetType === 'video' ? handleConnectRemoteVideoSource : handleConnectRemoteImageSource}
          onAddLocalSource={localFoldersSupported ? () => connectLocalFolderSource(uploadModalAssetType) : undefined}
          onRefreshSources={uploadModalAssetType === 'video' ? handleRefreshRemoteVideoSources : handleRefreshRemoteSources}
          onRemoveSource={uploadModalAssetType === 'video' ? handleDeleteRemoteVideoSource : handleDeleteRemoteSource}
          supportsLocalFolders={localFoldersSupported}
        />
      )}

      <div className="ff-settings__header">
        <SettingsBackButton theme={theme} onBack={onBack} />
        <div className="ff-settings__title ff-settings__title--inline">Backgrounds</div>
      </div>

      {/* Tabs: Images | Slide Sets | Videos */}
      <div role="tablist" aria-label="Background type" onKeyDown={handleTabListKeyDown} className="ff-view-tabs">
        <button {...tabProps('background', 'images', activeTab)} className={tabClass} onClick={() => setActiveTab('images')}>
          <ImageIcon size={14} strokeWidth={1.75} aria-hidden="true" /> Images
        </button>
        <button {...tabProps('background', 'slidesets', activeTab)} className={tabClass} onClick={() => setActiveTab('slidesets')}>
          <Images size={14} strokeWidth={1.75} aria-hidden="true" /> Slides
          {activeSlideSetId && <span className="ff-view-tab__dot" title="Slideshow active" aria-hidden="true" />}
          {activeSlideSetId && <span className="sr-only">(active)</span>}
        </button>
        <button {...tabProps('background', 'videos', activeTab)} className={tabClass} onClick={() => setActiveTab('videos')}>
          <Film size={14} strokeWidth={1.75} aria-hidden="true" /> Video
          {selectedVideoId && selectedVideoId !== 'None' && (
            <span className="ff-view-tab__dot" title="Video background active" aria-hidden="true" />
          )}
          {selectedVideoId && selectedVideoId !== 'None' && <span className="sr-only">(active)</span>}
        </button>
      </div>

      {/* Videos tab */}
      {activeTab === 'videos' && (
        <div {...tabPanelProps('background', 'videos')}>
        <BackgroundVideosPanel
          theme={theme}
          getTextOpacity={getTextOpacity}
          selectedVideoId={selectedVideoId}
          setSelectedVideoId={handleSelectVideo}
          getAllBackgroundVideos={getAllBackgroundVideos}
          getBackgroundVideoUrl={getBackgroundVideoUrl}
          uploadBackgroundVideo={uploadBackgroundVideo}
          deleteBackgroundVideo={deleteBackgroundVideo}
          onOpenUploadModal={() => setUploadModalAssetType('video')}
          onOpenLocalFolder={typeof addLocalVideoSource === 'function' ? async () => {
            if (typeof window.showDirectoryPicker !== 'function') {
              window.dispatchEvent(new CustomEvent('app-toast', {
                detail: { message: 'Local folders need a compatible browser with File System Access support.', type: 'error', ttl: 3500 }
              }));
              return;
            }

            try {
              const directoryHandle = await window.showDirectoryPicker();
              const source = await addLocalVideoSource(directoryHandle);
              window.dispatchEvent(new CustomEvent('app-toast', {
                detail: { message: `Connected local video folder: ${source.name}`, type: 'success', ttl: 3000 }
              }));
            } catch (error) {
              if (error?.name === 'AbortError') {
                return;
              }

              window.dispatchEvent(new CustomEvent('app-toast', {
                detail: { message: `❌ Failed to connect local video folder: ${error.message}`, type: 'error', ttl: 3500 }
              }));
            }
          } : undefined}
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
        </div>
      )}

      {/* Slide Sets tab */}
      {activeTab === 'slidesets' && (
        <div {...tabPanelProps('background', 'slidesets')}>
        <SlideSetPanel
          theme={theme}
          getTextOpacity={getTextOpacity}
          slideSets={slideSets}
          activeSlideSetId={activeSlideSetId}
          getAllBackgroundImages={getAllBackgroundImages}
          getBackgroundImageUrl={getBackgroundImageUrl}
          releaseBackgroundImageUrl={releaseBackgroundImageUrl}
          createSlideSet={createSlideSet}
          deleteSlideSet={deleteSlideSet}
          renameSlideSet={renameSlideSet}
          setSlideInterval={setSlideInterval}
          setSlideTransition={setSlideTransition}
          addImageToSet={addImageToSet}
          addVideoToSet={addVideoToSet}
          removeImageFromSet={removeImageFromSet}
          removeMediaItemFromSet={removeMediaItemFromSet}
          setActiveSlideSetId={handleSelectSlideSet}
          getAllBackgroundVideos={getAllBackgroundVideos}
          getBackgroundVideoUrl={getBackgroundVideoUrl}
          releaseBackgroundVideoUrl={releaseBackgroundVideoUrl}
        />
        </div>
      )}

      {/* Images tab content below */}
      {activeTab === 'images' && (<div {...tabPanelProps('background', 'images')} className="ff-view">
        <div className="ff-view__group-head">
          <h3 className="ff-label">
            <ImageIcon size={14} strokeWidth={1.75} aria-hidden="true" /> Background Images
          </h3>
          <div className="ff-view__actions">
            <Button
              size="sm"
              icon={<Plus size={14} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => setUploadModalAssetType('image')}
              title="Open image uploads"
              aria-label="Open image uploads"
            >
              Upload
            </Button>
            <Button
              size="sm"
              variant="danger"
              icon={<Trash size={14} strokeWidth={1.75} aria-hidden="true" />}
              onClick={handleDelete}
              aria-label={isDeleteDisabled ? 'Delete image (select a custom image first)' : `Delete ${featuredImage?.name || 'selected image'}`}
              disabled={isDeleteDisabled}
              title={isDeleteDisabled ? 'Select a custom image to delete' : 'Delete selected image'}
            >
              Delete
            </Button>
          </div>
        </div>

        {featuredImage ? (
          <figure className="ff-view-preview">
            <img src={imageUrls[featuredImage.id]} alt={`${featuredImage.name} preview`} />
            <figcaption>{featuredImage.name}</figcaption>
          </figure>
        ) : (
          <div className="ff-view-empty ff-view-empty--center">
            <ImageIcon size={20} strokeWidth={1.75} aria-hidden="true" />
            Select an image to feature it here.
          </div>
        )}

        <div role="group" aria-label="Background image choices" className="ff-option-grid ff-view__thumbs">
          {allImages.map(img => {
            const originCopy = getOriginCopy(img);
            const storageCopy = getStorageCopy(img);

            return (
              <button
                type="button"
                key={img.id}
                className="ff-option ff-view-thumb"
                onClick={() => handleSelectBackground(img.id)}
                aria-pressed={selectedBackgroundId === img.id}
                aria-label={img.id === 'None' ? 'No background image' : [img.name, originCopy?.label, storageCopy?.title].filter(Boolean).join(', ')}
              >
                {img.id === 'None' ? (
                  <span className="ff-view-thumb__center">
                    <ImageOff size={18} strokeWidth={1.75} aria-hidden="true" />
                    None
                  </span>
                ) : imageUrls[img.id] ? (
                  <>
                    {originCopy && (
                      <span className={`ff-view-thumb__origin ff-view-thumb__origin--${originCopy.tone}`}>{originCopy.label}</span>
                    )}
                    {storageCopy && (
                      <span className={`ff-view-store${storageCopy.stored ? ' is-stored' : ''}`} title={storageCopy.title}>
                        <Database size={10} strokeWidth={2} aria-hidden="true" />
                      </span>
                    )}
                    <img src={imageUrls[img.id]} alt="" />
                    <span className="ff-view-thumb__name">{img.name}</span>
                  </>
                ) : (
                  <span className="ff-view-thumb__center">Loading...</span>
                )}
              </button>
            );
          })}
        </div>

        <p className="ff-hint">
          Click an image to select it as your background. Uploads stay on this device. Remote images are validated before they appear here.
        </p>
      </div>)}
    </div>
  );
}
