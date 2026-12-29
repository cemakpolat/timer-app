import React from 'react';

export default function AchievementPopup({ theme, achievement }) {
  return (
    <div style={{ position: 'fixed', top: 80, left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '20px 32px', borderRadius: theme.borderRadius, zIndex: 1001, fontSize: 14, fontWeight: 600, boxShadow: '0 12px 40px rgba(0,0,0,0.4)', border: '2px solid rgba(255,255,255,0.2)', animation: 'slideDown 0.5s ease-out' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ fontSize: 40 }}>{achievement.icon}</div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>🎉 Achievement Unlocked!</div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{achievement.name}</div>
          <div style={{ fontSize: 12, opacity: 0.9, marginTop: 2 }}>{achievement.description}</div>
        </div>
      </div>
    </div>
  );
}
