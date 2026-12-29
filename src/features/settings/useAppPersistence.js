import { useEffect, useRef } from 'react';
import useAppDataManagement from '../../hooks/useAppDataManagement';
import usePersistentAppState from '../../hooks/usePersistentAppState';
import { performMigration, migrateLegacySavedTimers } from '../../services/migrationService';
import { defaultSavedTimers } from './defaults';

/**
 * Persisted app data (saved timers, history, stats), legacy migration and
 * export/import. Sound/theme values come from useAppSettings.
 */
export default function useAppPersistence({
  theme,
  themes,
  setTheme,
  alarmSoundType,
  setAlarmSoundType,
  alarmVolume,
  setAlarmVolume,
  ambientSoundType,
  setAmbientSoundType,
  ambientVolume,
  setAmbientVolume,
  weatherEffect,
  setWeatherEffect,
  weatherEffectFavorites,
  setWeatherEffectFavorites,
}) {
  const persistentState = usePersistentAppState(defaultSavedTimers);
  const {
    saved,
    setSaved,
    history,
    setHistory,
    repeatEnabled,
    setRepeatEnabled,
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
    monthlyStats,
    setMonthlyStats,
    timeCapsules,
    setTimeCapsules,
  } = persistentState;

  // Perform migration of legacy savedSequences to new customTimers format on app load
  const savedRef = useRef(saved);
  useEffect(() => {
    try {
      const legacySavedSequences = savedRef.current.filter(t => t.isSequence) || [];
      if (legacySavedSequences.length > 0) {
        const result = performMigration(legacySavedSequences);
        if (result.success) {
          console.log(`✓ Migration successful: ${result.migratedCount} sequences migrated to customTimers`);
        }
      }

      // Also migrate legacy simple timers (non-sequence saved items)
      const legacySimple = savedRef.current.filter(t => !t.isSequence) || [];
      if (legacySimple.length > 0) {
        try {
          const res2 = migrateLegacySavedTimers(legacySimple);
          if (res2.migrated && res2.migrated > 0) {
            console.log(`✓ Migrated ${res2.migrated} legacy simple timers into customTimers`);
          }
        } catch (err) {
          console.warn('Legacy simple timers migration failed:', err);
        }
      }
    } catch (err) {
      console.error('Error during migration:', err);
    }
  }, []); // Only run once on mount

  const { exportData, importData } = useAppDataManagement({
    achievements,
    alarmSoundType,
    alarmVolume,
    ambientSoundType,
    ambientVolume,
    currentStreak,
    firstTimerDate,
    history,
    lastCompletionDate,
    monthlyStats,
    repeatEnabled,
    saved,
    setAchievements,
    setAlarmSoundType,
    setAlarmVolume,
    setAmbientSoundType,
    setAmbientVolume,
    setCurrentStreak,
    setFirstTimerDate,
    setHistory,
    setLastCompletionDate,
    setMonthlyStats,
    setRepeatEnabled,
    setSaved,
    setTheme,
    setTimeCapsules,
    setTotalCompletions,
    setWeatherEffect,
    setWeatherEffectFavorites,
    themeName: theme.name,
    themes,
    timeCapsules,
    totalCompletions,
    weatherEffect,
    weatherEffectFavorites,
  });

  return { ...persistentState, exportData, importData };
}
