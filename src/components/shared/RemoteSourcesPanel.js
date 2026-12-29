import React from 'react';
import { CheckCircle2, Link2, Plus, RefreshCw, Trash2, AlertCircle } from 'lucide-react';
import { getContrastColor } from '../../utils/colorContrast';

const getStatusColor = (status, theme) => {
  if (status === 'ready') {
    return '#22c55e';
  }

  if (status === 'invalid' || status === 'error') {
    return '#ef4444';
  }

  return theme.accent;
};

export default function RemoteSourcesPanel({
  theme,
  getTextOpacity,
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
    <div style={{
      marginBottom: 14,
      borderRadius: theme.borderRadius,
      background: 'rgba(255,255,255,0.04)',
      border: `1px solid ${getTextOpacity(theme, 0.08)}`,
      padding: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0, marginBottom: 4, color: theme.text, fontSize: 12, fontWeight: 700 }}>
            <Link2 size={14} aria-hidden="true" /> {title}
          </h3>
          <div style={{ color: getTextOpacity(theme, 0.62), fontSize: 11, lineHeight: 1.4 }}>
            {description}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          {typeof onRefreshSources === 'function' && (
            <button
              type="button"
              onClick={onRefreshSources}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                borderRadius: theme.borderRadius,
                color: theme.text,
                padding: '6px 8px',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
              title="Refresh remote sources"
            >
              <RefreshCw size={12} aria-hidden="true" /> Refresh
            </button>
          )}
          {typeof onAddSource === 'function' && (
            <button
              type="button"
              onClick={onAddSource}
              style={{
                background: theme.accent,
                border: 'none',
                borderRadius: theme.borderRadius,
                color: getContrastColor(theme.accent),
                padding: '6px 8px',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
              title="Add remote source"
            >
              <Plus size={12} aria-hidden="true" /> {addRemoteLabel}
            </button>
          )}
          {typeof onAddLocalSource === 'function' && (
            <button
              type="button"
              onClick={onAddLocalSource}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                borderRadius: theme.borderRadius,
                color: theme.text,
                padding: '6px 8px',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
              title="Add local folder source"
            >
              <Plus size={12} aria-hidden="true" /> {addLocalLabel}
            </button>
          )}
        </div>
      </div>

      {sources.length === 0 && (
        <div style={{
          borderRadius: theme.borderRadius,
          padding: '10px 12px',
          fontSize: 11,
          color: getTextOpacity(theme, 0.62),
          background: 'rgba(255,255,255,0.03)',
        }}>
          {emptyStateText}
        </div>
      )}

      {sources.length > 0 && (
      <ul aria-label={`${title} list`} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {sources.map((source) => {
        const status = statusBySourceId.get(source.id);
        const statusColor = getStatusColor(status?.status, theme);
        const statusLabel = status?.status === 'ready'
          ? `${status.approvedCount} approved${status.rejectedCount ? `, ${status.rejectedCount} blocked` : ''}`
          : status?.errors?.[0] || 'Pending refresh';

        return (
          <li
            key={source.id}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: '9px 10px',
              borderRadius: theme.borderRadius,
              background: 'rgba(255,255,255,0.03)',
              border: `1px solid ${getTextOpacity(theme, 0.08)}`,
              marginTop: 8,
            }}
          >
            <div style={{ flexShrink: 0, color: statusColor, paddingTop: 1 }}>
              {status?.status === 'ready' ? <CheckCircle2 size={14} aria-hidden="true" /> : <AlertCircle size={14} aria-hidden="true" />}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' }}>
                <span style={{ color: theme.text, fontSize: 12, fontWeight: 600 }}>{source.name}</span>
                <span style={{
                  background: 'rgba(255,255,255,0.08)',
                  color: getTextOpacity(theme, 0.6),
                  fontSize: 10,
                  fontWeight: 600,
                  padding: '2px 6px',
                  borderRadius: 999,
                  textTransform: 'uppercase',
                }}>
                  {source.provider}
                </span>
              </div>
              <div style={{ color: getTextOpacity(theme, 0.62), fontSize: 11, lineHeight: 1.35 }}>
                {statusLabel}
              </div>
            </div>
            {typeof onRemoveSource === 'function' && (
              <button
                type="button"
                onClick={() => onRemoveSource(source.id)}
                aria-label={`Remove source ${source.name}`}
                style={{
                  background: 'rgba(239,68,68,0.12)',
                  border: 'none',
                  borderRadius: theme.borderRadius,
                  color: '#ef4444',
                  padding: '5px 7px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                }}
                title="Remove source"
              >
                <Trash2 size={12} aria-hidden="true" />
              </button>
            )}
          </li>
        );
      })}
      </ul>
      )}
    </div>
  );
}