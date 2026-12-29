import { useEffect } from 'react';

/**
 * Applies `?timer=` (shared timer) and `?joinRoom=` URL parameters on load and
 * then strips them from the URL, so later re-runs are no-ops.
 */
export default function useLaunchParams({ applySharedTimer, handleJoinRoom, setActiveMainTab }) {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedTimer = params.get('timer');
    const joinRoomParam = params.get('joinRoom');

    if (sharedTimer) {
      try {
        const decoded = JSON.parse(atob(sharedTimer));
        applySharedTimer(decoded);
        // Clean URL
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (error) {
        console.error('Failed to parse shared timer:', error);
      }
    }

    if (joinRoomParam) {
      try {
        // Switch to rooms tab
        setActiveMainTab('rooms');
        // Join the room
        handleJoinRoom(joinRoomParam);
        // Clean URL
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (error) {
        console.error('Failed to join room from URL:', error);
      }
    }
  }, [applySharedTimer, handleJoinRoom, setActiveMainTab]);
}
