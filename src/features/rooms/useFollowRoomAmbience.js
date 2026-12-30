import { useCallback, useState } from 'react';

export const FOLLOW_ROOM_AMBIENCE_KEY = 'followRoomAmbience';

const readPreference = () => {
  try {
    return localStorage.getItem(FOLLOW_ROOM_AMBIENCE_KEY) !== 'false';
  } catch (e) {
    return true;
  }
};

/**
 * Per-member choice to follow a room's phase ambience (scene colours, backdrop, sound).
 * Stored on this device only; on by default.
 */
export default function useFollowRoomAmbience() {
  const [followRoomAmbience, setFollowState] = useState(readPreference);

  const setFollowRoomAmbience = useCallback((value) => {
    setFollowState(value);
    try {
      localStorage.setItem(FOLLOW_ROOM_AMBIENCE_KEY, String(value));
    } catch (e) { /* storage unavailable (private mode) */ }
  }, []);

  return { followRoomAmbience, setFollowRoomAmbience };
}
