import { useCallback } from 'react';
import useMusicLibrary from '../../hooks/useMusicLibrary';
import useMusicPlayerState from '../../hooks/useMusicPlayerState';
import { useSound } from '../../hooks/useSound';
import { AMBIENT_SOUNDS } from '../../utils/constants';
import useBackgroundMedia from './useBackgroundMedia';

/**
 * Music player/library, alarm + ambient sound playback and background media.
 * Sound preferences come from useSettings (owned by the settings feature).
 */
export default function useMediaController({
  alarmSoundType,
  alarmVolume,
  ambientSoundType,
  ambientVolume,
  getCustomMusicUrl,
  phaseBackdrop = null,
}) {
  // Music footer visibility via shared player state.
  const { currentLabel: currentMusicLabel } = useMusicPlayerState();
  const isMusicFooterVisible = Boolean(currentMusicLabel);

  const musicLibrary = useMusicLibrary();

  const background = useBackgroundMedia({ phaseBackdrop });

  // Use sound hook
  const {
    playAlarm,
    startAmbient,
    stopAmbient,
    ambientAudioRef
  } = useSound({
    alarmType: alarmSoundType,
    alarmVolume,
    ambientType: ambientSoundType,
    ambientVolume
  });

  // Helper function to get sound file from ambient sound type
  const getSoundFile = useCallback((soundType) => {
    if (soundType === 'None') return null;
    
    // Check if it's a custom music file
    if (soundType.startsWith('custom_')) {
      const fileId = soundType.replace('custom_', '');
      return getCustomMusicUrl(fileId);
    }
    
    // Check built-in ambient sounds
    const soundConfig = AMBIENT_SOUNDS.find(s => s.name === soundType);
    console.log('[getSoundFile] Looking for:', soundType, '-> Found:', soundConfig ? soundConfig.file : null, 'in list:', AMBIENT_SOUNDS.map(s => s.name));
    return soundConfig ? soundConfig.file : null;
  }, [getCustomMusicUrl]);

  return {
    isMusicFooterVisible,
    musicLibrary,
    background,
    playAlarm,
    startAmbient,
    stopAmbient,
    ambientAudioRef,
    getSoundFile,
  };
}
