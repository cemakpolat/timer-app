import React, { useEffect, useId, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Film, Globe, Image as ImageIcon, LoaderCircle, ShieldCheck, X } from 'lucide-react';
import { previewRemoteMediaSource } from '../../services/remoteMediaLibraryService';
import '../../styles/ff-media.css';
import { Select } from '../ui';

const INITIAL_FORM = {
  provider: 'generic-manifest',
  name: '',
  manifestUrl: '',
  owner: '',
  repo: '',
  ref: 'main',
  path: 'catalog/manifest.json',
  allowedHostnames: '',
};

function formatBytes(bytes) {
  if (!bytes) {
    return 'Unknown size';
  }

  const mb = bytes / 1_048_576;
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }

  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function parseAllowedHostnames(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function getSourceInput(form, assetType) {
  if (form.provider === 'github') {
    return {
      provider: 'github',
      name: form.name.trim() || `${form.repo || 'GitHub'} ${assetType}s`,
      owner: form.owner.trim(),
      repo: form.repo.trim(),
      ref: form.ref.trim() || 'main',
      path: form.path.trim(),
      assetTypes: [assetType],
    };
  }

  return {
    provider: 'generic-manifest',
    name: form.name.trim(),
    manifestUrl: form.manifestUrl.trim(),
    allowedHostnames: parseAllowedHostnames(form.allowedHostnames),
    assetTypes: [assetType],
  };
}

function getBlockedReasonSummary(rejectedAssets = []) {
  const counts = new Map();

  rejectedAssets.forEach((asset) => {
    (asset.policyErrors || []).forEach((reason) => {
      counts.set(reason, (counts.get(reason) || 0) + 1);
    });
  });

  return Array.from(counts.entries())
    .sort((left, right) => right[1] - left[1])
    .slice(0, 4);
}

export default function RemoteSourceConfigurator({
  assetType,
  onConnect,
  onCancel,
  embedded = false,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const idPrefix = useId();
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [preview, setPreview] = useState({
    status: 'idle',
    approvedAssets: [],
    rejectedAssets: [],
    errors: [],
  });

  const titleLabel = assetType === 'video'
    ? 'Remote Video Source'
    : assetType === 'audio'
      ? 'Remote Music Source'
      : 'Remote Image Source';
  const sourceInput = useMemo(() => getSourceInput(form, assetType), [assetType, form]);
  const blockedReasons = useMemo(() => getBlockedReasonSummary(preview.rejectedAssets), [preview.rejectedAssets]);
  const isCompactLayout = embedded || (typeof window !== 'undefined' && window.innerWidth < 760);

  useEffect(() => {
    setPreview({
      status: 'idle',
      approvedAssets: [],
      rejectedAssets: [],
      errors: [],
    });
  }, [assetType, form]);

  const canPreview = form.provider === 'github'
    ? Boolean(form.owner.trim() && form.repo.trim() && form.path.trim())
    : Boolean(form.manifestUrl.trim());

  const handlePreview = async () => {
    setIsPreviewing(true);
    try {
      const result = await previewRemoteMediaSource(sourceInput, assetType);
      setPreview(result);
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleConnect = async () => {
    await onConnect(sourceInput);
  };

  const assetNoun = assetType === 'video' ? 'videos' : assetType === 'audio' ? 'tracks' : 'images';
  const canConnect = preview.status === 'ready' && preview.approvedAssets.length > 0;
  const iconProps = { size: 16, strokeWidth: 1.75, 'aria-hidden': true };
  const field = (key, label, placeholder) => (
    <div className="ff-field">
      <label htmlFor={`${idPrefix}-${key}`} className="ff-field__label">{label}</label>
      <input
        id={`${idPrefix}-${key}`}
        className="ff-input"
        value={form[key]}
        onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
        placeholder={placeholder}
      />
    </div>
  );

  return (
    <section
      aria-labelledby={`${idPrefix}-title`}
      className={`ff-media-config${embedded ? ' ff-media-config--embedded' : ''}`}
    >
      <div className="ff-media-config__head">
        <div className="ff-media-config__titles">
          <h3 id={`${idPrefix}-title`} className="ff-media-config__title">
            {titleLabel}
          </h3>
          <p className="ff-hint">
            Choose a source provider, fill in only the fields it needs, preview approved assets, and connect the source once it passes policy.
          </p>
        </div>
        {typeof onCancel === 'function' && (
          <button
            type="button"
            className="ff-icon-btn ff-icon-btn--sm"
            onClick={onCancel}
            aria-label={`Close ${titleLabel.toLowerCase()} form`}
            title="Close"
          >
            <X {...iconProps} />
          </button>
        )}
      </div>

      <div className={`ff-media-config__grid${isCompactLayout ? ' ff-media-config__grid--compact' : ''}`}>
        <div className="ff-media-config__form ff-form">
          <div className="ff-field">
            <label htmlFor={`${idPrefix}-provider`} className="ff-field__label">Provider</label>
            <Select
              id={`${idPrefix}-provider`}
              className="ff-input ff-select"
              value={form.provider}
              onChange={(event) => setForm((current) => ({ ...current, provider: event.target.value }))}
            >
              <option value="generic-manifest">HTTPS manifest</option>
              <option value="github">GitHub repository</option>
            </Select>
            <p className="ff-hint">Switch providers to reveal the exact fields required for that source type.</p>
          </div>

          {field('name', 'Source name', assetType === 'video' ? 'Calm loop videos' : assetType === 'audio' ? 'Focus music library' : 'Focus image library')}

          {form.provider === 'generic-manifest' && (
            <>
              <div className="ff-field">
                <label htmlFor={`${idPrefix}-manifest-url`} className="ff-field__label">Manifest URL</label>
                <input
                  id={`${idPrefix}-manifest-url`}
                  className="ff-input"
                  type="url"
                  value={form.manifestUrl}
                  onChange={(event) => setForm((current) => ({ ...current, manifestUrl: event.target.value }))}
                  placeholder="https://cdn.example.com/catalog/manifest.json"
                />
              </div>
              <div className="ff-field">
                <label htmlFor={`${idPrefix}-hostnames`} className="ff-field__label">Extra asset hostnames</label>
                <input
                  id={`${idPrefix}-hostnames`}
                  className="ff-input"
                  value={form.allowedHostnames}
                  onChange={(event) => setForm((current) => ({ ...current, allowedHostnames: event.target.value }))}
                  placeholder="cdn.example.com, images.example.com"
                />
              </div>
            </>
          )}

          {form.provider === 'github' && (
            <>
              <div className="ff-field-grid ff-field-grid--2">
                {field('owner', 'Owner', 'acme')}
                {field('repo', 'Repository', 'media-library')}
              </div>
              <div className="ff-field-grid ff-field-grid--2">
                {field('ref', 'Branch or ref', 'main')}
                {field('path', 'Manifest path', 'catalog/manifest.json')}
              </div>
            </>
          )}

          <div className="ff-callout ff-callout--plain">
            <ShieldCheck {...iconProps} />
            <div>
              <strong>Policy preview</strong>
              <div className="ff-muted">
                Only approved {assetNoun} appear in the preview. Blocked files stay hidden and are summarized below.
              </div>
            </div>
          </div>
        </div>

        <div className="ff-media-config__preview">
          <div className="ff-media-config__preview-head">
            <div>
              <div className="ff-media-heading">Preview approved assets</div>
              <p className="ff-hint">Review what users will actually see before connecting this source.</p>
            </div>
            <button
              type="button"
              className="ff-btn ff-btn--secondary ff-btn--sm"
              onClick={handlePreview}
              disabled={!canPreview || isPreviewing}
            >
              {isPreviewing ? <LoaderCircle {...iconProps} className="spin" /> : (assetType === 'video' ? <Film {...iconProps} /> : assetType === 'audio' ? <Globe {...iconProps} /> : <ImageIcon {...iconProps} />)}
              {isPreviewing ? 'Checking…' : 'Preview'}
            </button>
          </div>

          {preview.errors.length > 0 && (
            <div className="ff-callout ff-callout--danger" role="alert">
              <AlertCircle {...iconProps} />
              <div>
                <strong>Source check failed</strong>
                <div>{preview.errors.join(' ')}</div>
              </div>
            </div>
          )}

          {preview.status === 'ready' && (
            <div className="ff-stack">
              <div className="ff-chip-row ff-chip-row--wrap">
                <span className="ff-badge ff-media-badge--success">
                  <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" /> {preview.approvedAssets.length} approved
                </span>
                <span className="ff-badge ff-media-badge--danger">
                  <AlertCircle size={14} strokeWidth={1.75} aria-hidden="true" /> {preview.rejectedAssets.length} blocked
                </span>
              </div>

              {blockedReasons.length > 0 && (
                <div className="ff-card ff-card--inset ff-media-config__reasons">
                  <div className="ff-field__label">Most common blocked reasons</div>
                  <div className="ff-chip-row ff-chip-row--wrap">
                    {blockedReasons.map(([reason, count]) => (
                      <span key={reason} className="ff-badge ff-media-tag">
                        {count} x {reason}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {preview.approvedAssets.length > 0 && (
            <div className="ff-media-grid">
              {preview.approvedAssets.map((asset) => (
                <div key={asset.id} className="ff-media-tile">
                  <div className="ff-media-tile__thumb">
                    {asset.assetType === 'image' ? (
                      <img src={asset.url} alt={asset.name} />
                    ) : asset.assetType === 'audio' ? (
                      <div className="ff-media-tile__placeholder">
                        <Globe size={22} strokeWidth={1.75} aria-hidden="true" />
                        <span>Streamed audio</span>
                      </div>
                    ) : asset.posterUrl ? (
                      <img src={asset.posterUrl} alt={asset.name} />
                    ) : (
                      <div className="ff-media-tile__placeholder">
                        <Film size={22} strokeWidth={1.75} aria-hidden="true" />
                        <span>Poster not provided</span>
                      </div>
                    )}
                    <span className="ff-badge ff-media-tile__type">{asset.assetType}</span>
                  </div>
                  <div className="ff-media-tile__body">
                    <div className="ff-media-tile__name">{asset.name}</div>
                    <div className="ff-media-tile__meta">
                      {formatBytes(asset.size)}
                      {(asset.assetType === 'video' || asset.assetType === 'audio') && asset.duration ? ` · ${asset.duration}s` : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {preview.status === 'ready' && preview.approvedAssets.length === 0 && (
            <p className="ff-media-empty">
              Nothing passed the current rules. Adjust the source or fix the manifest and preview again.
            </p>
          )}

          {preview.status === 'idle' && (
            <p className="ff-media-empty ff-media-empty--dashed">
              Preview the source to see which {assetNoun} are approved and visible to users.
            </p>
          )}
        </div>
      </div>

      <div className="ff-media-config__footer">
        <p className="ff-hint">
          Mobile-safe flow: connect only after preview. The saved source will expose approved assets only.
        </p>
        <div className="ff-media-actions">
          {typeof onCancel === 'function' && (
            <button type="button" className="ff-btn ff-btn--ghost ff-btn--sm" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button
            type="button"
            className="ff-btn ff-btn--primary ff-btn--sm"
            onClick={handleConnect}
            disabled={!canConnect}
          >
            Connect source
          </button>
        </div>
      </div>
    </section>
  );
}
