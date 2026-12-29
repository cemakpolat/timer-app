import React from 'react';
import { getTextOpacity } from '../../utils/colorContrast';

export default function ActiveUsersIndicator({ theme, activeUsers }) {
  return (
    <div style={{ textAlign: 'center', marginBottom: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', animation: 'pulse 2s ease-in-out infinite' }} />
      <div style={{ fontSize: 14, color: getTextOpacity(theme, 0.7) }}>
        <span style={{ fontWeight: 600, color: theme.accent }}>{activeUsers}</span> people getting focused right now
      </div>
    </div>
  );
}
