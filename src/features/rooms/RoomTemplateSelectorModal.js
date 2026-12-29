import React, { Suspense, lazy } from 'react';
import LazyLoadingFallback from '../../components/LazyLoadingFallback';
import { getTextOpacity } from '../../utils/colorContrast';

const RoomTemplateSelector = lazy(() => import('../../components/panels/RoomTemplateSelector'));

export default function RoomTemplateSelectorModal({ theme, rooms }) {
  const { setShowTemplateSelector, handleSelectTemplate, selectedTemplate, handleCreateRoomFromTemplate } = rooms;

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.8)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1001,
      padding: 20,
      overflowY: 'auto'
    }}>
      <div style={{
        background: theme.bg,
        borderRadius: theme.borderRadius,
        width: '100%',
        maxWidth: 1200,
        maxHeight: '90vh',
        overflowY: 'auto',
        position: 'relative'
      }}>
        <button
          onClick={() => setShowTemplateSelector(false)}
          style={{
            position: 'sticky',
            top: 20,
            right: 20,
            float: 'right',
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            borderRadius: theme.borderRadius,
            padding: 8,
            color: getTextOpacity(theme, 0.6),
            cursor: 'pointer',
            fontSize: 20,
            zIndex: 10
          }}
        >
          ✕
        </button>

        <Suspense fallback={<LazyLoadingFallback theme={theme} />}>
          <RoomTemplateSelector
            theme={theme}
            onSelectTemplate={handleSelectTemplate}
            onSkip={() => setShowTemplateSelector(false)}
          />
        </Suspense>

        {selectedTemplate && (
          <div style={{ padding: 20, borderTop: `1px solid rgba(255,255,255,0.1)`, textAlign: 'center', background: theme.card }}>
            <button
              onClick={handleCreateRoomFromTemplate}
              style={{
                background: theme.accent,
                color: '#000',
                border: 'none',
                borderRadius: theme.borderRadius,
                padding: '12px 24px',
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 600,
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => e.target.style.transform = 'scale(1.05)'}
              onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
            >
              Create Room from {selectedTemplate.name}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
