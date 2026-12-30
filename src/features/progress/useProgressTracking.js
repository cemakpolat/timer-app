import { useCallback, useState } from 'react';
import useCompletionTracking from '../../hooks/useCompletionTracking';

/**
 * Completion history, achievements, time capsules and smart suggestions.
 */
export default function useProgressTracking(persistence) {
  const {
    history,
    setHistory,
    currentStreak,
    setCurrentStreak,
    lastCompletionDate,
    setLastCompletionDate,
    totalCompletions,
    setTotalCompletions,
    achievements,
    setAchievements,
    firstTimerDate,
    setFirstTimerDate,
    setMonthlyStats,
    dailyChallenge,
    setDailyChallenge,
    timeCapsules,
    setTimeCapsules,
  } = persistence;

  const [showCapsuleInput, setShowCapsuleInput] = useState(false);
  const [capsuleMessage, setCapsuleMessage] = useState('');
  const {
    achievementDefinitions,
    showAchievement,
    showCapsuleNotification,
    dismissCapsuleNotification,
    addToHistory,
    createTimeCapsule: saveTimeCapsule,
  } = useCompletionTracking({
    history,
    setHistory,
    currentStreak,
    setCurrentStreak,
    lastCompletionDate,
    setLastCompletionDate,
    totalCompletions,
    setTotalCompletions,
    achievements,
    setAchievements,
    firstTimerDate,
    setFirstTimerDate,
    setMonthlyStats,
    dailyChallenge,
    setDailyChallenge,
    timeCapsules,
    setTimeCapsules,
  });

  // Time capsule functions
  // Uses the typed draft by default; the assistant passes its own message.
  const createTimeCapsule = (message) => {
    const text = typeof message === 'string' ? message : capsuleMessage;
    if (!saveTimeCapsule(text)) return false;

    setCapsuleMessage('');
    setShowCapsuleInput(false);
    return true;
  };

  // Smart suggestions based on history
  const getSmartSuggestions = useCallback(() => {
      if (history.length < 3) return [];

      const suggestions = [];

      // Analyze completion times
      const morningCompletions = history.filter(h => {
          const hour = new Date(h.completedAt).getHours();
          return hour >= 6 && hour < 12;
      }).length;

      const afternoonCompletions = history.filter(h => {
          const hour = new Date(h.completedAt).getHours();
          return hour >= 12 && hour < 18;
      }).length;

      const eveningCompletions = history.filter(h => {
          const hour = new Date(h.completedAt).getHours();
          return hour >= 18 && hour < 24;
      }).length;

      // Time of day suggestion
      if (morningCompletions > afternoonCompletions && morningCompletions > eveningCompletions) {
          suggestions.push({ kind: 'morning', text: `You're ${Math.round((morningCompletions / history.length) * 100)}% more productive in the morning` });
      } else if (eveningCompletions > morningCompletions && eveningCompletions > afternoonCompletions) {
          suggestions.push({ kind: 'evening', text: `You focus best in the evening (${Math.round((eveningCompletions / history.length) * 100)}% of completions)` });
      }

      // Average session length
      const avgSeconds = history.reduce((sum, h) => sum + (h.totalSeconds || 0), 0) / history.length;
      const avgMins = Math.round(avgSeconds / 60);
      if (avgMins > 0) {
          suggestions.push({ kind: 'duration', text: `Your average session is ${avgMins} minutes` });
      }

      // Day of week pattern
      const dayCompletions = {};
      history.forEach(h => {
          const day = new Date(h.completedAt).getDay();
          dayCompletions[day] = (dayCompletions[day] || 0) + 1;
      });
      const bestDay = Object.entries(dayCompletions).sort((a, b) => b[1] - a[1])[0];
      if (bestDay) {
          const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          suggestions.push({ kind: 'day', text: `${dayNames[bestDay[0]]} is your most productive day` });
      }

      // Motivational based on streak
      if (currentStreak >= 3) {
          suggestions.push({ kind: 'streak', text: `Keep it up! ${currentStreak} day streak is impressive` });
      }

      return suggestions.slice(0, 3); // Max 3 suggestions
  }, [history, currentStreak]);

  return {
    achievementDefinitions,
    showAchievement,
    showCapsuleNotification,
    dismissCapsuleNotification,
    addToHistory,
    showCapsuleInput,
    setShowCapsuleInput,
    capsuleMessage,
    setCapsuleMessage,
    createTimeCapsule,
    getSmartSuggestions,
  };
}
