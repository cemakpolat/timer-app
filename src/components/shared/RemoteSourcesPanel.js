import React from 'react';
import { CheckCircle2, Link2, Plus, RefreshCw, Trash2, AlertCircle, Loader2 } from 'lucide-react';
import '../../styles/ff-media.css';

const getStatusTone = (status) => {
  if (status === 'ready') return 'success';
  if (status === 'invalid' || status === 'error') return 'danger';
  return 'pending';
};

const iconProps = { size: 16, strokeWidth: 1.75, 'aria-hidden': true };

export default function RemoteSourcesPanel({
  title,
  description,
  sources = [],
  sourceStatuses = [],
  onAddSource,
  onAddLocalSource,
  onRefreshSources,
  onRemoveSource,
  addRemoteLabel = 'Add Remote',
  addLocalLabel = 'Add Local Folder',
  emptyStateText = 'No sources connected yet.',
}) {
  const statusBySourceId = new Map(sourceStatuses.map((status) => [status.sourceId, status]));

  return (
    <section className="ff-card ff-card--inset ff-media-sources">
      <div className="ff-media-sources__head">
        <div className="ff-media-sources__titles">
          <h3 className="ff-media-heading">
            <Link2 {...iconProps} /> {title}
          </h3>
          {description && <p className="ff-hint">{description}</p>}
        </div>
        <div className="ff-media-actions">
          {typeof onRefreshSources === 'function' && (
            <button type="button" className="ff-btn ff-btn--ghost ff-btn--sm" onClick={onRefreshSources} title="Refresh remote sources">
              <RefreshCw {...iconProps} /> Refresh
            </button>
          )}
          {typeof onAddSource === 'function' && (
            <button type="button" className="ff-btn ff-btn--primary ff-btn--sm" onClick={onAddSource} title="Add remote source">
              <Plus {...iconProps} /> {addRemoteLabel}
            </button>
          )}
          {typeof onAddLocalSource === 'function' && (
            <button type="button" className="ff-btn ff-btn--secondary ff-btn--sm" onClick={onAddLocalSource} title="Add local folder source">
              <Plus {...iconProps} /> {addLocalLabel}
            </button>
          )}
        </div>
      </div>

      {sources.length === 0 && (
        <p className="ff-media-empty">{emptyStateText}</p>
      )}

      {sources.length > 0 && (
        <ul aria-label={`${title} list`} className="ff-list">
          {sources.map((source) => {
            const status = statusBySourceId.get(source.id);
            const tone = getStatusTone(status?.status);
            const statusLabel = status?.status === 'ready'
              ? `${status.approvedCount} approved${status.rejectedCount ? `, ${status.rejectedCount} blocked` : ''}`
              : status?.errors?.[0] || 'Pending refresh';

            return (
              <li key={source.id} className="ff-list-item ff-media-row">
                <span className={`ff-media-status ff-media-status--${tone}`}>
                  {tone === 'success' && <CheckCircle2 {...iconProps} />}
                  {tone === 'danger' && <AlertCircle {...iconProps} />}
                  {tone === 'pending' && <Loader2 {...iconProps} />}
                </span>
                <div className="ff-media-row__body">
                  <div className="ff-media-row__title">
                    <span className="ff-media-row__name">{source.name}</span>
                    <span className="ff-badge ff-media-tag">{source.provider}</span>
                  </div>
                  <div className="ff-media-row__meta">{statusLabel}</div>
                </div>
                {typeof onRemoveSource === 'function' && (
                  <button
                    type="button"
                    className="ff-icon-btn ff-icon-btn--sm ff-icon-btn--danger"
                    onClick={() => onRemoveSource(source.id)}
                    aria-label={`Remove source ${source.name}`}
                    title="Remove source"
                  >
                    <Trash2 {...iconProps} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
