import React, { useState } from 'react';
import { Check, ChevronDown, Database, Film, FolderOpen, Play, Trash2, Upload, VideoOff, Volume2, VolumeX } from 'lucide-react';
import { Button, IconButton } from '../ui';
import '../../styles/ff-views.css';

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const mb = bytes / 1_048_576;
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`;
}

function getVideoStorageCopy(video = {}) {
  const stored = !video.isRemote && !video.isLocal;

  return {
    stored,
    title: stored
      ? 'Stored in browser storage'
      : video.isLocal
        ? 'Not stored in browser storage · local folder'
        : 'Not stored in browser storage · remote source',
    subtitle: stored
      ? `Stored in browser · ${formatBytes(video.size)}`
      : video.isLocal
        ? `Local folder${video.sourceName ? ` · ${video.sourceName}` : ''} · ${formatBytes(video.size)}`
        : `Remote source${video.sourceName ? ` · ${video.sourceName}` : ''} · ${formatBytes(video.size)}`,
  };
}

export default function BackgroundVideosPanel({
  selectedVideoId,
  setSelectedVideoId,
  getAllBackgroundVideos,
  deleteBackgroundVideo,
  onOpenUploadModal,
  onOpenLocalFolder,
  videoLoopFade,
  setVideoLoopFade,
  videoAudioEnabled = false,
  setVideoAudioEnabled,
}) {
  const [loopFadeOpen, setLoopFadeOpen] = useState(false);
  const videos = getAllBackgroundVideos ? getAllBackgroundVideos() : [];

  const handleDelete = async (id) => {
    try {
      await deleteBackgroundVideo(id);
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: '✅ Video deleted.', type: 'success', ttl: 2500 },
      }));
    } catch (err) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: { message: `❌ ${err.message}`, type: 'error', ttl: 3000 },
      }));
    }
  };

  const listedVideos = videos.filter(v => v.id !== 'None');
  const hasActiveVideo = Boolean(selectedVideoId && selectedVideoId !== 'None');

  return (
    <div className="ff-view">
      <div className="ff-view__group-head">
        <h3 className="ff-label">
          <Film size={14} strokeWidth={1.75} aria-hidden="true" /> Background Videos
        </h3>
        <div className="ff-view__actions">
          <Button
            size="sm"
            icon={<Upload size={14} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onOpenUploadModal}
            title="Open video uploads"
            aria-label="Open video uploads"
          >
            Upload
          </Button>
          {typeof onOpenLocalFolder === 'function' && (
            <Button
              size="sm"
              variant="secondary"
              icon={<FolderOpen size={14} strokeWidth={1.75} aria-hidden="true" />}
              onClick={onOpenLocalFolder}
              title="Open local video folder"
              aria-label="Open local video folder"
            >
              Folder
            </Button>
          )}
        </div>
      </div>

      <p className="ff-hint">
        MP4 · WebM · OGG &nbsp;|&nbsp; Max 50 MB per video.
        Upload opens browser storage, local folder, and remote source options.
      </p>

      <div role="group" aria-label="Background video choices" className="ff-view__group">
        <button
          type="button"
          className="ff-option ff-view-row"
          onClick={() => setSelectedVideoId('None')}
          aria-pressed={selectedVideoId === 'None'}
          aria-label="No background video"
        >
          <span className="ff-option__icon" aria-hidden="true"><VideoOff size={16} strokeWidth={1.75} /></span>
          <span className="ff-option__text"><span className="ff-option__title">None</span></span>
          {selectedVideoId === 'None' && <Check size={16} strokeWidth={2} aria-hidden="true" className="ff-view-row__check" />}
        </button>

        {listedVideos.map(video => {
          const isSelected = selectedVideoId === video.id;
          const storageCopy = getVideoStorageCopy(video);

          return (
            <div key={video.id} className="ff-view-video-row">
              <button
                type="button"
                className="ff-option ff-view-row"
                onClick={() => setSelectedVideoId(video.id)}
                aria-pressed={isSelected}
                aria-label={`${video.name}, ${storageCopy.title}`}
              >
                <span className="ff-option__icon" aria-hidden="true">
                  {isSelected ? <Check size={16} strokeWidth={2} /> : <Play size={14} strokeWidth={1.75} />}
                </span>
                <span className="ff-option__text">
                  <span className="ff-option__title">{video.name}</span>
                  <span className="ff-option__desc">{storageCopy.subtitle}</span>
                </span>
                <span className={`ff-view-store${storageCopy.stored ? ' is-stored' : ''}`} title={storageCopy.title}>
                  <Database size={11} strokeWidth={2} aria-hidden="true" />
                </span>
              </button>
              {!video.isRemote && (
                <IconButton
                  className="ff-icon-btn--sm"
                  tone="danger"
                  label={`Delete video ${video.name}`}
                  title="Delete video"
                  onClick={(e) => { e.stopPropagation(); handleDelete(video.id); }}
                >
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                </IconButton>
              )}
            </div>
          );
        })}
      </div>

      {listedVideos.length === 0 && (
        <div className="ff-view-empty ff-view-empty--center">
          <Film size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>
            No videos available yet.
            <br />Upload a local file or connect a remote source.
          </span>
        </div>
      )}

      {hasActiveVideo && typeof setVideoAudioEnabled === 'function' && (
        <div className="ff-switch-row ff-view-switch-row">
          <span className="ff-option__icon" aria-hidden="true">
            {videoAudioEnabled ? <Volume2 size={16} strokeWidth={1.75} /> : <VolumeX size={16} strokeWidth={1.75} />}
          </span>
          <span className="ff-option__text">
            <span className="ff-option__title">Video Audio</span>
            <span className="ff-option__desc">
              Play the video's original sound, or keep it muted so the app's own music stays in control.
            </span>
          </span>
          <button
            type="button"
            role="switch"
            className="ff-view-switch"
            aria-checked={videoAudioEnabled}
            aria-label="Background video audio"
            onClick={() => setVideoAudioEnabled(!videoAudioEnabled)}
            title={videoAudioEnabled ? 'Video audio on' : 'Video audio off'}
          />
        </div>
      )}

      {/* Loop-fade settings — only shown when a video is active */}
      {hasActiveVideo && videoLoopFade && setVideoLoopFade && (
        <div className="ff-view-collapse">
          <div className="ff-view-collapse__head">
            <button
              type="button"
              className="ff-view-collapse__toggle"
              onClick={() => setLoopFadeOpen((v) => !v)}
              aria-expanded={loopFadeOpen}
            >
              <span>Loop Transition Fade</span>
              <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              role="switch"
              className="ff-view-switch"
              aria-checked={videoLoopFade.enabled}
              aria-label="Loop transition fade"
              onClick={() => setVideoLoopFade((s) => ({ ...s, enabled: !s.enabled }))}
              title={videoLoopFade.enabled ? 'Loop fade on' : 'Loop fade off'}
            />
          </div>

          {loopFadeOpen && (
            <div className="ff-view-collapse__body">
              <p className="ff-hint">
                Briefly fades the video at the loop point so the cut from end→start is invisible.
                Recommended off for very short loops (&lt;2 s).
              </p>

              {videoLoopFade.enabled && (
                <>
                  <div className="ff-view-field">
                    <span>Fade color</span>
                    <input
                      type="color"
                      className="ff-view-color"
                      value={videoLoopFade.color}
                      onChange={(e) => setVideoLoopFade((s) => ({ ...s, color: e.target.value }))}
                      title="Fade-to color"
                      aria-label="Loop fade color"
                    />
                    <span className="ff-view-field__value">{videoLoopFade.color.toUpperCase()}</span>
                  </div>

                  <div className="ff-view-field">
                    <span>Depth</span>
                    <input
                      type="range" min={0} max={1} step={0.05}
                      className="ff-range"
                      value={videoLoopFade.opacity}
                      onChange={(e) => setVideoLoopFade((s) => ({ ...s, opacity: parseFloat(e.target.value) }))}
                      title={`Fade depth: ${Math.round(videoLoopFade.opacity * 100)}%`}
                      aria-label="Loop fade depth"
                    />
                    <span className="ff-view-field__value">{Math.round(videoLoopFade.opacity * 100)}%</span>
                  </div>

                  <div className="ff-view-field">
                    <span>Duration</span>
                    <input
                      type="range" min={100} max={3000} step={100}
                      className="ff-range"
                      value={videoLoopFade.duration}
                      onChange={(e) => setVideoLoopFade((s) => ({ ...s, duration: parseInt(e.target.value, 10) }))}
                      title={`Fade duration: ${videoLoopFade.duration} ms`}
                      aria-label="Loop fade duration"
                    />
                    <span className="ff-view-field__value">{videoLoopFade.duration} ms</span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
