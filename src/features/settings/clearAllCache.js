import { DEFAULT_THEMES } from './defaults';
import { reloadAssistantState } from '../assistant/assistantSettings';

/**
 * Clears localStorage and resets every feature to its initial state.
 */
export default function clearAllCache({ settings, persistence, timer, library, navigation }) {
  try {
    // Clear localStorage
    localStorage.clear();
    reloadAssistantState();

    // Reset all state to defaults
    persistence.resetPersistentState();
    settings.setTheme(DEFAULT_THEMES[0]);
    settings.setThemes([...DEFAULT_THEMES]);
    library.setCollapsedGroups({});
    timer.resetTimerState();

    // Reset UI states
    navigation.setActiveMainTab('rooms');
    navigation.setActiveFeatureTab(null);
    library.resetTimerLibraryState();
    settings.setShowThemes(false);
    settings.setShowSettings(false);

    window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: '✅ Cache cleared! App reset to initial state.', type: 'success', ttl: 3000 } }));
    settings.setShowClearCacheModal(false);
  } catch (error) {
    console.error('Failed to clear cache:', error);
    window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: '❌ Failed to clear cache', type: 'error', ttl: 3000 } }));
  }
}
