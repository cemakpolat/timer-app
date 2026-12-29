import React, { useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Cloud, Database, Film, Image as ImageIcon, Upload } from 'lucide-react';
import RemoteSourcesPanel from './RemoteSourcesPanel';
import RemoteSourceConfigurator from './RemoteSourceConfigurator';
import useDialogFocus from '../../hooks/useDialogFocus';
import { handleTabListKeyDown, tabPanelProps, tabProps } from './tabs';
import { Modal } from '../ui';
import '../../styles/ff-media.css';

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

function getAssetCopy(assetType) {
  return assetType === 'video'
    ? {
        title: 'Video Uploads',
        plural: 'videos',
        singular: 'Video',
        icon: Film,
        accept: 'video/mp4,video/webm,video/ogg',
        emptyStoredText: 'No browser-stored videos yet.',
        sourcesTitle: 'Video Sources',
        sourcesDescription: 'Connect a local folder or a public manifest source for streamed videos.',
        noSourcesText: 'No video sources connected yet.',
      }
    : {
        title: 'Image Uploads',
        plural: 'images',
        singular: 'Image',
        icon: ImageIcon,
        accept: 'image/*',
        emptyStoredText: 'No browser-stored images yet.',
        sourcesTitle: 'Image Sources',
        sourcesDescription: 'Connect a local folder or a public manifest source for streamed images.',
        noSourcesText: 'No image sources connected yet.',
      };
}

function getStorageState(item = {}) {
  if (item.isStored) {
    return { label: 'Stored', detail: 'Stored in browser storage', tone: 'success' };
  }

  if (item.isLocal || item.provider === 'local-folder' || item.sourceType === 'local-folder') {
    return { label: 'Not stored', detail: 'Loaded from a local folder', tone: 'warning' };
  }

  return { label: 'Not stored', detail: 'Streamed from a remote source', tone: 'info' };
}

export function StorageBadge({ item }) {
  const storageState = getStorageState(item);

  return (
    <span title={storageState.detail} className={`ff-badge ff-media-badge--${storageState.tone}`}>
      <Database size={12} strokeWidth={1.75} aria-hidden="true" />
      {storageState.label}
    </span>
  );
}

export default function MediaUploadsModal({
  theme,
  getTextOpacity,
  assetType,
  onClose,
  uploadedItems = [],
  onUploadFile,
  sources = [],
  sourceStatuses = [],
  onAddRemoteSource,
  onAddLocalSource,
  onRefreshSources,
  onRemoveSource,
  supportsLocalFolders,
}) {
  const assetCopy = getAssetCopy(assetType);
  const TitleIcon = assetCopy.icon;
  const [activeTab, setActiveTab] = useState('stored');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showRemoteConfigurator, setShowRemoteConfigurator] = useState(false);
  const uploadInputRef = useRef(null);
  const dialogRef = useDialogFocus({ onClose });
  const idPrefix = `media-uploads-${assetType}`;

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file || typeof onUploadFile !== 'function') {
      event.target.value = '';
      return;
    }

    setUploadError('');
    setIsUploading(true);

    try {
      await onUploadFile(file);
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: {
          message: `${assetCopy.singular} uploaded successfully!`,
          type: 'success',
          ttl: 3000,
        },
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
      titleId={`${idPrefix}-title`}
      title={assetCopy.title}
      subtitle={<span id={`${idPrefix}-description`}>Upload files into browser storage or manage local-folder and remote-source connections from one place.</span>}
      describedBy={`${idPrefix}-description`}
      icon={<TitleIcon size={22} strokeWidth={1.75} />}
      size="lg"
      className="ff-media-modal"
      footer={(
        <>
          <p className="ff-hint ff-media-footer-note">
            Browser uploads use IndexedDB. Local folders and remote manifests stay outside browser storage and load on demand.
          </p>
          <button type="button" className="ff-btn ff-btn--primary ff-btn--md" onClick={onClose}>
            Done
          </button>
        </>
      )}
    >
      <div role="tablist" aria-label={`${assetCopy.title} sections`} onKeyDown={handleTabListKeyDown} className="ff-seg ff-media-tabs">
        <button {...tabProps(idPrefix, 'stored', activeTab)} className="ff-seg__item" onClick={() => setActiveTab('stored')}>
          <TitleIcon {...iconProps} /> Stored
        </button>
        <button {...tabProps(idPrefix, 'connections', activeTab)} className="ff-seg__item" onClick={() => setActiveTab('connections')}>
          <Cloud {...iconProps} /> Connections
        </button>
      </div>

      {activeTab === 'stored' && (
        <div {...tabPanelProps(idPrefix, 'stored')} className="ff-media-panel">
          <section className="ff-card ff-card--inset ff-media-sources">
            <div className="ff-media-sources__head">
              <div className="ff-media-sources__titles">
                <h3 className="ff-media-heading">
                  Browser-stored {assetCopy.plural}
                </h3>
                <p className="ff-hint">
                  These files live in browser storage and stay available even when the original file is gone.
                </p>
              </div>
              <button
                type="button"
                className="ff-btn ff-btn--primary ff-btn--sm"
                onClick={() => uploadInputRef.current?.click()}
                disabled={isUploading}
              >
                <Upload {...iconProps} /> {isUploading ? 'Uploading…' : `Upload ${assetCopy.singular}`}
              </button>
            </div>
            <input
              ref={uploadInputRef}
              aria-label={`${assetCopy.singular} file to upload`}
              tabIndex={-1}
              id={`media-upload-${assetType}`}
              type="file"
              accept={assetCopy.accept}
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

            {uploadedItems.length > 0 ? (
              <div role="list" aria-label={`Browser-stored ${assetCopy.plural}`} className="ff-list ff-media-scroll">
                {uploadedItems.map((item) => (
                  <div role="listitem" key={item.id} className="ff-list-item ff-media-row">
                    <span className="ff-media-row__icon">
                      <TitleIcon {...iconProps} />
                    </span>
                    <div className="ff-media-row__body">
                      <div className="ff-media-row__name">{item.name}</div>
                      <div className="ff-media-row__meta">{formatBytes(item.size) || 'Stored asset'}</div>
                    </div>
                    <StorageBadge item={{ ...item, isStored: true }} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="ff-media-empty">{assetCopy.emptyStoredText}</p>
            )}
          </section>
        </div>
      )}

      {activeTab === 'connections' && (
        <div {...tabPanelProps(idPrefix, 'connections')} className="ff-media-panel">
          <RemoteSourcesPanel
            theme={theme}
            getTextOpacity={getTextOpacity}
            title={assetCopy.sourcesTitle}
            description={assetCopy.sourcesDescription}
            sources={sources}
            sourceStatuses={sourceStatuses}
            onAddSource={typeof onAddRemoteSource === 'function' ? () => setShowRemoteConfigurator(true) : undefined}
            onAddLocalSource={supportsLocalFolders ? onAddLocalSource : undefined}
            onRefreshSources={onRefreshSources}
            onRemoveSource={onRemoveSource}
            emptyStateText={assetCopy.noSourcesText}
          />

          {showRemoteConfigurator && typeof onAddRemoteSource === 'function' && (
            <RemoteSourceConfigurator
              embedded
              theme={theme}
              getTextOpacity={getTextOpacity}
              assetType={assetType}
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
            <h3 className="ff-media-heading">Storage legend</h3>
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
