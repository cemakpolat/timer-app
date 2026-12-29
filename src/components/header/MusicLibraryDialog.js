import React, { useCallback } from 'react';
import MusicLibraryModal from '../MusicLibraryModal';

// Wires the shared MusicLibraryModal to the header's music library actions and toasts.
const MusicLibraryDialog = ({
  theme,
  getTextOpacity,
  onClose,
  ambientSound,
  clearCurrentPlaybackSelection,
  customMusicFiles,
  musicSelections,
  musicSources,
  musicSourceStatuses,
  availableMusicAssets,
  uploadCustomMusic,
  addRemoteMusicSource,
  addLocalMusicSource,
  deleteMusicSource,
  refreshMusicLibrary,
  addMusicSelection,
  removeMusicSelection,
  reorderMusicSelection,
  getMusicSelectionStatus,
  supportsLocalMusicFolders,
}) => {
  const handleRefreshMusicSources = useCallback(async () => {
    try {
      await refreshMusicLibrary();
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Music sources refreshed.', type: 'success', ttl: 2500 }
      }));
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ Failed to refresh music sources: ${error.message}`, type: 'error', ttl: 3500 }
      }));
    }
  }, [refreshMusicLibrary]);

  const handleConnectRemoteMusicSource = useCallback(async (sourceInput) => {
    try {
      const source = await addRemoteMusicSource(sourceInput);
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `Connected remote music source: ${source.name}`, type: 'success', ttl: 3000 }
      }));
      return source;
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ Failed to connect remote music source: ${error.message}`, type: 'error', ttl: 3500 }
      }));
      throw error;
    }
  }, [addRemoteMusicSource]);

  const handleAddLocalMusicSource = useCallback(async () => {
    if (!supportsLocalMusicFolders || typeof window.showDirectoryPicker !== 'function') {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Local folders need a compatible browser with File System Access support.', type: 'error', ttl: 3500 }
      }));
      return;
    }

    try {
      const directoryHandle = await window.showDirectoryPicker();
      const source = await addLocalMusicSource(directoryHandle, {
        name: `${directoryHandle.name} music`,
      });
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `Connected local music folder: ${source.name}`, type: 'success', ttl: 3000 }
      }));
    } catch (error) {
      if (error?.name === 'AbortError') {
        return;
      }

      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ Failed to connect local music folder: ${error.message}`, type: 'error', ttl: 3500 }
      }));
    }
  }, [addLocalMusicSource, supportsLocalMusicFolders]);

  const handleDeleteMusicSource = useCallback(async (sourceId) => {
    try {
      await deleteMusicSource(sourceId);
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Music source removed.', type: 'success', ttl: 2500 }
      }));
    } catch (error) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ Failed to remove music source: ${error.message}`, type: 'error', ttl: 3500 }
      }));
    }
  }, [deleteMusicSource]);

  const handleAddMusicLibrarySelection = useCallback((asset) => {
    addMusicSelection(asset);
    window.dispatchEvent(new CustomEvent('app-toast', {
      detail: { message: `Added to music queue: ${asset.name}`, type: 'success', ttl: 2200 }
    }));
  }, [addMusicSelection]);

  const handleRemoveMusicLibrarySelection = useCallback((selectionId) => {
    const selection = musicSelections.find((item) => item.selectionId === selectionId);
    removeMusicSelection(selectionId);
    if (ambientSound === `library_${selectionId}`) {
      clearCurrentPlaybackSelection();
    }
    window.dispatchEvent(new CustomEvent('app-toast', {
      detail: { message: selection ? `Removed from queue: ${selection.name}` : 'Track removed from queue', type: 'success', ttl: 2200 }
    }));
  }, [ambientSound, clearCurrentPlaybackSelection, musicSelections, removeMusicSelection]);

  const handleMoveMusicLibrarySelection = useCallback((fromIndex, toIndex) => {
    reorderMusicSelection(fromIndex, toIndex);
  }, [reorderMusicSelection]);

  return (
    <MusicLibraryModal
      theme={theme}
      getTextOpacity={getTextOpacity}
      onClose={onClose}
      customMusicFiles={customMusicFiles}
      sources={musicSources}
      sourceStatuses={musicSourceStatuses}
      availableAssets={availableMusicAssets}
      selectedQueue={musicSelections}
      onUploadCustomMusic={uploadCustomMusic}
      onAddRemoteSource={handleConnectRemoteMusicSource}
      onAddLocalSource={handleAddLocalMusicSource}
      onRefreshSources={handleRefreshMusicSources}
      onRemoveSource={handleDeleteMusicSource}
      onAddSelection={handleAddMusicLibrarySelection}
      onRemoveSelection={handleRemoveMusicLibrarySelection}
      onMoveSelection={handleMoveMusicLibrarySelection}
      getSelectionStatus={getMusicSelectionStatus}
      supportsLocalFolders={supportsLocalMusicFolders}
    />
  );
};

export default MusicLibraryDialog;
