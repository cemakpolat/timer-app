import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronUp, Cloud, Music, Plus, Search, Trash2, Upload } from 'lucide-react';
import RemoteSourceConfigurator from './shared/RemoteSourceConfigurator';
import RemoteSourcesPanel from './shared/RemoteSourcesPanel';
import { StorageBadge } from './shared/MediaUploadsModal';
import { Modal } from './ui';
import '../styles/ff-media.css';
import { formatMusicTime } from '../utils/formatters';
import useDialogFocus from '../hooks/useDialogFocus';
import { handleTabListKeyDown, tabPanelProps, tabProps } from './shared/tabs';

function statusCopy(status) {
  if (status === 'missing-source') {
    return { label: 'Source unavailable', tone: 'danger' };
  }

  if (status === 'missing-asset') {
    return { label: 'Track missing from source', tone: 'warning' };
  }

  return { label: 'Ready', tone: 'success' };
}

function formatDuration(duration) {
  if (!duration || duration <= 0) {
    return null;
  }

  return formatMusicTime(Math.round(duration));
}

function formatBytes(bytes) {
  if (!bytes) {
    return null;
  }

  const mb = bytes / 1_048_576;
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }

  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function MusicLibraryModal({
  theme,
  getTextOpacity,
  onClose,
  customMusicFiles = [],
  sources = [],
  sourceStatuses = [],
  availableAssets = [],
  selectedQueue = [],
  onUploadCustomMusic,
  onAddRemoteSource,
  onAddLocalSource,
  onRefreshSources,
  onRemoveSource,
  onAddSelection,
  onRemoveSelection,
  onMoveSelection,
  getSelectionStatus,
  supportsLocalFolders,
}) {
  const [activeTab, setActiveTab] = useState('library');
  const [searchValue, setSearchValue] = useState('');
  const [showRemoteConfigurator, setShowRemoteConfigurator] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const uploadInputRef = useRef(null);
  const dialogRef = useDialogFocus({ onClose });

  const queuedAssetIds = useMemo(() => new Set(selectedQueue.map((item) => `${item.sourceId}:${item.assetId}`)), [selectedQueue]);

  const filteredAssets = useMemo(() => {
    const normalizedSearch = searchValue.trim().toLowerCase();
    if (!normalizedSearch) {
      return availableAssets;
    }

    return availableAssets.filter((asset) => {
      const haystack = [asset.name, asset.sourceName, asset.relativePath]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [availableAssets, searchValue]);

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file || typeof onUploadCustomMusic !== 'function') {
      event.target.value = '';
      return;
    }

    setUploadError('');
    setIsUploading(true);

    try {
      await onUploadCustomMusic(file);
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: 'Music file uploaded successfully!', type: 'success', ttl: 3000 },
      }));
    } catch (error) {
      setUploadError(error.message || 'Upload failed.');
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  const iconProps = { size: 16, strokeWidth: 1.75, 'aria-hidden': true };

  return (
    <Modal
      dialogRef={dialogRef}
      onClose={onClose}
      titleId="music-library-title"
      title="Music Library"
      subtitle={<span id="music-library-description">Connect local folders or cloud sources, then curate the exact track order that playback should follow.</span>}
      describedBy="music-library-description"
      icon={<Music size={22} strokeWidth={1.75} />}
      size="xl"
      className="ff-media-modal ff-music-library"
      footer={(
        <>
          <p className="ff-hint ff-media-footer-note">
            Browser uploads are stored locally. Folder and cloud sources stay connection-only and stream on demand.
          </p>
          <button type="button" className="ff-btn ff-btn--primary ff-btn--md" onClick={onClose}>
            <Check {...iconProps} /> Done
          </button>
        </>
      )}
    >
      <div role="tablist" aria-label="Music library sections" onKeyDown={handleTabListKeyDown} className="ff-seg ff-media-tabs">
        <button
          {...tabProps('music-library', 'library', activeTab)}
          className="ff-seg__item"
          onClick={() => setActiveTab('library')}
        >
          <Music {...iconProps} /> Library
        </button>
        <button
          {...tabProps('music-library', 'connections', activeTab)}
          className="ff-seg__item"
          onClick={() => setActiveTab('connections')}
        >
          <Cloud {...iconProps} /> Connections
        </button>
      </div>

      {activeTab === 'library' && (
        <div {...tabPanelProps('music-library', 'library')} className="ff-music-library__columns">
          <div className="ff-media-panel">
            <section className="ff-card ff-card--inset ff-media-sources">
              <div className="ff-media-sources__head">
                <div className="ff-media-sources__titles">
                  <h3 className="ff-media-heading">Uploaded to Browser</h3>
                  <p className="ff-hint">
                    Upload tracks into browser storage, then select them directly from the sound settings list.
                  </p>
                </div>
                <button
                  type="button"
                  className="ff-btn ff-btn--primary ff-btn--sm"
                  onClick={() => uploadInputRef.current?.click()}
                  disabled={isUploading}
                >
                  <Upload {...iconProps} /> {isUploading ? 'Uploading…' : 'Upload Music'}
                </button>
              </div>
              <input
                ref={uploadInputRef}
                id="music-library-upload"
                aria-label="Music file to upload"
                tabIndex={-1}
                type="file"
                accept="audio/*"
                onChange={handleUpload}
                disabled={isUploading}
                style={{ display: 'none' }}
              />

              {uploadError && (
                <div role="alert" className="ff-callout ff-callout--danger">
                  <AlertCircle {...iconProps} />
                  <span>{uploadError}</span>
                </div>
              )}

              {customMusicFiles.length > 0 ? (
                <div role="list" aria-label="Uploaded tracks" className="ff-list ff-media-scroll ff-media-scroll--short">
                  {customMusicFiles.map((file) => (
                    <div role="listitem" key={file.id} className="ff-list-item ff-media-row">
                      <span className="ff-media-row__icon">
                        <Music {...iconProps} />
                      </span>
                      <div className="ff-media-row__body">
                        <div className="ff-media-row__name">{file.name}</div>
                        <div className="ff-media-row__meta">{formatBytes(file.size) || 'Stored track'}</div>
                      </div>
                      <StorageBadge item={{ isStored: true }} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="ff-media-empty">No uploaded tracks yet.</p>
              )}
            </section>

            {!supportsLocalFolders && (
              <div className="ff-callout ff-callout--warning">
                <AlertTriangle {...iconProps} />
                <span>Local folders need a browser with File System Access support. Cloud sources and uploaded tracks still work here.</span>
              </div>
            )}

            <section className="ff-card ff-card--inset ff-media-sources">
              <div className="ff-media-sources__head">
                <div className="ff-media-sources__titles">
                  <h3 className="ff-media-heading">Available Tracks</h3>
                  <p className="ff-hint">
                    Browse approved tracks from connected sources and add them to the saved queue.
                  </p>
                </div>
              </div>
              <div className="ff-input-icon">
                <Search {...iconProps} />
                <input
                  type="search"
                  className="ff-input"
                  aria-label="Search tracks or sources"
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                  placeholder="Search tracks or sources"
                />
              </div>

              {filteredAssets.length > 0 ? (
                <div role="list" aria-label="Available tracks" className="ff-list ff-media-scroll">
                  {filteredAssets.map((asset) => {
                    const alreadyQueued = queuedAssetIds.has(`${asset.sourceId}:${asset.id}`);

                    return (
                      <div role="listitem" key={`${asset.sourceId}:${asset.id}`} className="ff-list-item ff-media-row">
                        <span className={`ff-media-row__icon${alreadyQueued ? '' : ' ff-media-row__icon--muted'}`}>
                          <Music {...iconProps} />
                        </span>
                        <div className="ff-media-row__body">
                          <div className="ff-media-row__name">{asset.name}</div>
                          <div className="ff-media-row__meta-line">
                            <span className="ff-media-row__meta">
                              {asset.sourceName || 'Unknown source'}
                              {formatDuration(asset.duration) ? ` · ${formatDuration(asset.duration)}` : ''}
                            </span>
                            <StorageBadge item={asset} />
                          </div>
                        </div>
                        <button
                          type="button"
                          className={`ff-btn ff-btn--sm ${alreadyQueued ? 'ff-btn--ghost' : 'ff-btn--secondary'}`}
                          onClick={() => onAddSelection(asset)}
                          disabled={alreadyQueued}
                          aria-label={alreadyQueued ? `${asset.name} is in the queue` : `Add ${asset.name} to the queue`}
                        >
                          {alreadyQueued ? <Check {...iconProps} /> : <Plus {...iconProps} />} {alreadyQueued ? 'Added' : 'Add'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="ff-media-empty">
                  {availableAssets.length === 0
                    ? 'No tracks are available yet. Connect a source and refresh.'
                    : 'No tracks matched the current search.'}
                </p>
              )}
            </section>
          </div>

          <div className="ff-media-panel">
            <section className="ff-card ff-card--inset ff-media-sources">
              <div className="ff-media-sources__head">
                <div className="ff-media-sources__titles">
                  <h3 className="ff-media-heading">Saved Playback Queue</h3>
                  <p className="ff-hint">
                    The player uses this order for selected music sources and streams each track on demand.
                  </p>
                </div>
                <span className="ff-badge ff-media-count">
                  <span aria-hidden="true">{selectedQueue.length}</span>
                  <span className="sr-only">{selectedQueue.length} {selectedQueue.length === 1 ? 'track' : 'tracks'} in the queue</span>
                </span>
              </div>

              <ol aria-label="Saved playback queue" className="ff-list ff-media-scroll ff-media-scroll--tall">
                {selectedQueue.map((selection, index) => {
                  const selectionStatus = getSelectionStatus(selection);
                  const copy = statusCopy(selectionStatus);

                  return (
                    <li key={selection.selectionId} className="ff-list-item ff-media-row">
                      <span className={`ff-media-status ff-media-status--${copy.tone}`}>
                        {selectionStatus === 'ready' ? <CheckCircle2 {...iconProps} /> : <AlertCircle {...iconProps} />}
                      </span>

                      <div className="ff-media-row__body">
                        <div className="ff-media-row__name">{selection.name}</div>
                        <div className="ff-media-row__meta-line">
                          <span className="ff-media-row__meta">
                            {copy.label}
                            {formatDuration(selection.duration) ? ` · ${formatDuration(selection.duration)}` : ''}
                          </span>
                          <StorageBadge item={selection} />
                        </div>
                      </div>

                      <div className="ff-media-row__actions">
                        <button
                          type="button"
                          className="ff-icon-btn ff-icon-btn--sm"
                          onClick={() => onMoveSelection(index, index - 1)}
                          disabled={index === 0}
                          title="Move up"
                          aria-label={`Move ${selection.name} up`}
                        >
                          <ChevronUp {...iconProps} />
                        </button>
                        <button
                          type="button"
                          className="ff-icon-btn ff-icon-btn--sm"
                          onClick={() => onMoveSelection(index, index + 1)}
                          disabled={index === selectedQueue.length - 1}
                          title="Move down"
                          aria-label={`Move ${selection.name} down`}
                        >
                          <ChevronDown {...iconProps} />
                        </button>
                        <button
                          type="button"
                          className="ff-icon-btn ff-icon-btn--sm ff-icon-btn--danger"
                          onClick={() => onRemoveSelection(selection.selectionId)}
                          title="Remove from queue"
                          aria-label={`Remove ${selection.name} from the queue`}
                        >
                          <Trash2 {...iconProps} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {selectedQueue.length === 0 && (
                <p className="ff-media-empty">Add tracks from the left pane to build the saved music queue.</p>
              )}
            </section>
          </div>
        </div>
      )}

      {activeTab === 'connections' && (
        <div {...tabPanelProps('music-library', 'connections')} className="ff-media-panel">
          <RemoteSourcesPanel
            theme={theme}
            getTextOpacity={getTextOpacity}
            title="Music Sources"
            description="Connect a local folder for browser-picked files or add a public manifest source for streamed music."
            sources={sources}
            sourceStatuses={sourceStatuses}
            onAddSource={() => setShowRemoteConfigurator(true)}
            onAddLocalSource={supportsLocalFolders ? onAddLocalSource : undefined}
            onRefreshSources={onRefreshSources}
            onRemoveSource={onRemoveSource}
            emptyStateText="No music sources connected yet."
          />

          {showRemoteConfigurator && (
            <RemoteSourceConfigurator
              embedded
              theme={theme}
              getTextOpacity={getTextOpacity}
              assetType="audio"
              onCancel={() => setShowRemoteConfigurator(false)}
              onConnect={async (sourceInput) => {
                await onAddRemoteSource(sourceInput);
                setShowRemoteConfigurator(false);
              }}
            />
          )}

          {!supportsLocalFolders && (
            <div className="ff-callout ff-callout--warning">
              <AlertTriangle {...iconProps} />
              <span>Local folders need a browser with File System Access support. Browser-stored uploads still work here.</span>
            </div>
          )}

          <section className="ff-card ff-card--inset ff-media-sources">
            <h3 className="ff-media-heading">Storage behavior</h3>
            <div className="ff-stack">
              <div className="ff-kv">
                <span>Uploaded into browser storage</span>
                <StorageBadge item={{ isStored: true }} />
              </div>
              <div className="ff-kv">
                <span>Connected local folder</span>
                <StorageBadge item={{ isLocal: true }} />
              </div>
              <div className="ff-kv">
                <span>Remote manifest source</span>
                <StorageBadge item={{ isRemote: true }} />
              </div>
            </div>
          </section>
        </div>
      )}
    </Modal>
  );
}
