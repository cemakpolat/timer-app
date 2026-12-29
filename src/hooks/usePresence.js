import { useState, useEffect, useCallback } from 'react';
import RealtimeServiceFactory from '../services/RealtimeServiceFactory';
import { logger } from '../utils/logger';
import { normalizeActiveUsersCount } from '../utils/presenceCount';

/**
 * Hook for managing user presence and active users count
 *
 * Usage:
 *   const { activeUsers, updatePresence, isOnline } = usePresence();
 *
 * Features:
 * - Subscribes to the server-maintained count (stats/activeUsers), a single number,
 *   instead of downloading the whole presence list
 * - Automatic heartbeat
 * - Presence survives hidden tabs; onDisconnect removes it on real departures
 * - Cleanup on unmount
 */
const usePresence = ({ enableHeartbeat = true, heartbeatInterval = 60000 } = {}) => {
  const [activeUsers, setActiveUsers] = useState(0);
  const [isOnline, setIsOnline] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Fetch active users count (single read)
   */
  const fetchActiveUsers = useCallback(async () => {
    try {
      const service = RealtimeServiceFactory.getServiceSafe();
      if (!service) {
        // Service not initialized yet, skip
        return;
      }
      const count = await service.getActiveUsersCount();
      setActiveUsers(normalizeActiveUsersCount(count));
      setError(null);
    } catch (err) {
      logger.error('Failed to fetch active users:', err);
      setError(err.message);
    }
  }, []);

  /**
   * Update user presence manually
   */
  const updatePresence = useCallback(async (metadata = {}) => {
    try {
      const service = RealtimeServiceFactory.getServiceSafe();
      if (!service) return;
      await service.updatePresence(undefined, metadata);
      setIsOnline(true);
      setError(null);
    } catch (err) {
      logger.error('Failed to update presence:', err);
      setError(err.message);
      setIsOnline(false);
    }
  }, []);

  /**
   * Remove user presence
   */
  const removePresence = useCallback(async () => {
    try {
      const service = RealtimeServiceFactory.getServiceSafe();
      if (!service) return;
      await service.removePresence();
      setIsOnline(false);
    } catch (err) {
      logger.error('Failed to remove presence:', err);
    }
  }, []);

  useEffect(() => {
    let unsubscribeCount = null;
    let disposed = false;

    const initialize = async () => {
      try {
        // Check if service is initialized
        let service;
        try {
          service = RealtimeServiceFactory.getService();
        } catch (err) {
          // Service not initialized yet, skip
          return;
        }

        // Start heartbeat if enabled
        if (enableHeartbeat) {
          service.startPresenceHeartbeat(heartbeatInterval);
          setIsOnline(true);
        }

        // Listen to the active users count; re-subscribe if initialize runs again
        if (unsubscribeCount) unsubscribeCount();
        unsubscribeCount = null;
        if (typeof service.subscribeToActiveUsers === 'function') {
          const unsubscribe = service.subscribeToActiveUsers((count) => {
            if (!disposed) setActiveUsers(normalizeActiveUsersCount(count));
          });
          unsubscribeCount = typeof unsubscribe === 'function' ? unsubscribe : null;
        } else {
          await fetchActiveUsers();
        }

      } catch (err) {
        logger.error('Failed to initialize presence:', err);
        setError(err.message);
      }
    };

    initialize();

    // If the factory initializes later, run initialize again
    const onInit = () => {
      initialize().catch(logger.error);
    };
    RealtimeServiceFactory.onInit(onInit);

    // Cleanup on unmount
    return () => {
      disposed = true;
      if (unsubscribeCount) unsubscribeCount();
      unsubscribeCount = null;

      // Remove presence when component unmounts
      try {
        const service = RealtimeServiceFactory.getServiceSafe();
        if (service) {
          service.stopPresenceHeartbeat();
          service.removePresence().catch(console.error);
        }
      } catch (err) {
        // Service already cleaned up
      }

      RealtimeServiceFactory.offInit(onInit);
    };
  }, [enableHeartbeat, heartbeatInterval, fetchActiveUsers]);

  // A hidden tab is still present (the user may be working in another tab). Real departures
  // are handled server-side by onDisconnect (see FirebaseService.enablePresenceTracking).
  // When the tab becomes visible again, refresh lastSeen in case timers were throttled.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && enableHeartbeat) {
        updatePresence();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enableHeartbeat, updatePresence]);

  return {
    activeUsers,
    isOnline,
    error,
    updatePresence,
    removePresence,
    refresh: fetchActiveUsers
  };
};

export default usePresence;
