import React from 'react';
import { useDesign } from '../../design/DesignContext';

export default function ActiveUsersIndicator({ activeUsers }) {
  const { design, label } = useDesign();
  if (!design.layout.showPresence) return null;
  return (
    <div className="ff-presence">
      <div className="ff-presence__pill ff-glass" role="status">
        <span className="ff-presence__dot" aria-hidden="true" />
        <span>
          <span className="ff-presence__count">{activeUsers}</span> {label('presence.suffix')}
        </span>
      </div>
    </div>
  );
}
