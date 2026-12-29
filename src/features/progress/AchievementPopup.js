import React from 'react';
import { Sparkles } from 'lucide-react';
import { getAchievementIcon } from '../../components/ui/icons';

export default function AchievementPopup({ achievement }) {
  const Icon = getAchievementIcon(achievement.id);
  return (
    <div className="ff-unlock" role="status" aria-live="polite">
      <div className="ff-unlock__medal" aria-hidden="true">
        <Icon size={26} strokeWidth={1.75} />
      </div>
      <div className="ff-unlock__body">
        <div className="ff-unlock__eyebrow">
          <Sparkles size={13} strokeWidth={2} aria-hidden="true" /> Achievement unlocked
        </div>
        <div className="ff-unlock__title">{achievement.name}</div>
        <div className="ff-unlock__desc">{achievement.description}</div>
      </div>
    </div>
  );
}
