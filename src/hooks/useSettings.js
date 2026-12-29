import { useState, useEffect, useCallback, useRef } from 'react';
import { saveFileBlob, getFileBlob, deleteFileBlob, clearAllFileBlobs } from '../services/indexeddb';
import { logger } from '../utils/logger';
import { DEFAULT_WEATHER_CONFIG } from '../utils/weatherEffects';

/**
 * Safe localStorage getter with error handling
 */
const getSafeLocalStorage = (key, defaultValue, parser = (v) => v) => {
  try {
    const value = localStorage.getItem(key);
    return value !== null ? parser(value) : defaultValue;
  } catch (error) {
    logger.error(`Failed to load ${key}:`, error);
    return defaultValue;
  }
};

const parseStringArray = (value) => {
  const parsed = JSON.parse(value);
  return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
};

/**
 * Custom hook to manage application settings
 * Optimized to reduce localStorage operations and improve performance
 * Handles alarm sound, volume, animations and repeat preferences
 */
const useSettings = () => {
  // Alarm sound settings
  const [alarmSoundType, setAlarmSoundType] = useState(() => 
    getSafeLocalStorage('alarmSoundType', 'bell')
  );

  const [alarmVolume, setAlarmVolume] = useState(() => 
    getSafeLocalStorage('alarmVolume', 0.5, parseFloat)
  );

  // UI preferences
  const [repeatEnabled, setRepeatEnabled] = useState(() => 
    getSafeLocalStorage('repeatEnabled', false, v => v === 'true')
  );

  // Scene settings
  const [weatherEffect, setWeatherEffect] = useState(() => 
    getSafeLocalStorage('weatherEffect', 'none')
  );

  const [weatherEffectFavorites, setWeatherEffectFavorites] = useState(() =>
    getSafeLocalStorage('weatherEffectFavorites', [], parseStringArray)
  );

  // Scene configuration (color, opacity)
  const [weatherConfig, setWeatherConfig] = useState(() => {
    try {
      const stored = localStorage.getItem('weatherConfig');
      if (stored) {
        const parsed = JSON.parse(stored);
        // Merge stored config with defaults to ensure all keys exist
        return { ...DEFAULT_WEATHER_CONFIG, ...parsed };
      }
      return DEFAULT_WEATHER_CONFIG;
    } catch (error) {
      logger.error('Failed to load weatherConfig:', error);
      return DEFAULT_WEATHER_CONFIG;
    }
  });

  // Ambient sound settings
  const [ambientSoundType, setAmbientSoundType] = useState(() => 
    getSafeLocalStorage('ambientSoundType', 'None')
  );

  const [ambientVolume, setAmbientVolume] = useState(() => 
    getSafeLocalStorage('ambientVolume', 0.3, parseFloat)
  );

  // Custom music files - store file references in memory for this session
  const [customMusicFiles, setCustomMusicFiles] = useState(() => 
    getSafeLocalStorage('customMusicFiles', [], JSON.parse)
  );

  // In-memory storage for file data during session
  const fileStorageRef = useRef(new Map());
  
  // Track if settings have changed to batch localStorage writes
  const saveTimeoutRef = useRef(null);

  // On mount: restore persisted file blobs from IndexedDB for known metadata
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        for (const f of customMusicFiles) {
          try {
            const blob = await getFileBlob(f.id);
            if (blob && mounted) {
              const url = URL.createObjectURL(blob);
              fileStorageRef.current.set(f.id, { blob, url });
            }
          } catch (err) {
            logger.warn('Failed to restore blob for', f.id, err);
          }
        }
      } catch (err) {
        logger.error('Error restoring custom music files from IndexedDB', err);
      }
    })();
    return () => { mounted = false; };
  }, [customMusicFiles]); // Include customMusicFiles to ensure effect runs when it changes
  
  // Debounced localStorage save function to batch writes
  // Pending writes are keyed so a later save never cancels an earlier, different key.
  const pendingSavesRef = useRef(new Map());
  const lastValuesRef = useRef(new Map());
  const flushSaves = useCallback(() => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    const pending = pendingSavesRef.current;
    pendingSavesRef.current = new Map();
    pending.forEach((pendingValue, pendingKey) => {
      try {
        localStorage.setItem(pendingKey, pendingValue);
      } catch (error) {
        logger.error(`Failed to save ${pendingKey}:`, error);
      }
    });
  }, []);

  const debouncedSave = useCallback((key, value) => {
    // The first value for a key is what was just loaded, so only persist real changes.
    const isFirst = !lastValuesRef.current.has(key);
    const unchanged = lastValuesRef.current.get(key) === value;
    lastValuesRef.current.set(key, value);
    if (isFirst || unchanged) return;
    pendingSavesRef.current.set(key, value);
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(flushSaves, 100); // 100ms debounce
  }, [flushSaves]);

  // Never lose a pending write when the page is reloaded or closed.
  useEffect(() => {
    window.addEventListener('pagehide', flushSaves);
    return () => {
      window.removeEventListener('pagehide', flushSaves);
      flushSaves();
    };
  }, [flushSaves]);

  // Batch persist all settings changes
  useEffect(() => {
    debouncedSave('alarmSoundType', alarmSoundType);
  }, [alarmSoundType, debouncedSave]);

  useEffect(() => {
    debouncedSave('alarmVolume', alarmVolume.toString());
  }, [alarmVolume, debouncedSave]);

  useEffect(() => {
    debouncedSave('repeatEnabled', repeatEnabled.toString());
  }, [repeatEnabled, debouncedSave]);

  useEffect(() => {
    debouncedSave('weatherEffect', weatherEffect);
  }, [weatherEffect, debouncedSave]);

  useEffect(() => {
    debouncedSave('weatherEffectFavorites', JSON.stringify(weatherEffectFavorites));
  }, [weatherEffectFavorites, debouncedSave]);

  useEffect(() => {
    debouncedSave('weatherConfig', JSON.stringify(weatherConfig));
  }, [weatherConfig, debouncedSave]);

  useEffect(() => {
    debouncedSave('ambientSoundType', ambientSoundType);
  }, [ambientSoundType, debouncedSave]);

  useEffect(() => {
    debouncedSave('ambientVolume', ambientVolume.toString());
  }, [ambientVolume, debouncedSave]);

  useEffect(() => {
    debouncedSave('customMusicFiles', JSON.stringify(customMusicFiles));
  }, [customMusicFiles, debouncedSave]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  // Custom music file management
  const uploadCustomMusic = useCallback(async (file) => {
    // Validate file type
    const allowedTypes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/wave', 'audio/ogg', 'audio/aac', 'audio/flac'];
    if (!allowedTypes.includes(file.type)) {
      throw new Error('Unsupported file format. Please upload MP3, WAV, OGG, AAC, or FLAC files.');
    }

    // Validate file size (10MB limit)
    const maxSize = 10 * 1024 * 1024; // 10MB in bytes
    if (file.size > maxSize) {
      throw new Error('File size exceeds 10MB limit.');
    }

    // Check for duplicate names
    const existingNames = customMusicFiles.map(f => f.name.toLowerCase());
    if (existingNames.includes(file.name.toLowerCase())) {
      throw new Error('A file with this name already exists.');
    }

    const fileId = Date.now().toString();

    // Persist blob to IndexedDB
    await saveFileBlob(fileId, file);

    // Create object URL for session playback and store in memory map
    const url = URL.createObjectURL(file);
    fileStorageRef.current.set(fileId, { blob: file, url });

    // Store only metadata in localStorage
    const extIndex = file.name.lastIndexOf('.');
    const ext = extIndex > 0 ? file.name.slice(extIndex) : '';
    const musicFile = {
      id: fileId,
      name: file.name,
      originalName: file.name,
      ext,
      size: file.size,
      type: file.type,
      uploadedAt: new Date().toISOString()
    };

    setCustomMusicFiles(prev => [...prev, musicFile]);
    return musicFile;
  }, [customMusicFiles]);

  const getCustomMusicUrl = useCallback((fileId) => {
    const entry = fileStorageRef.current.get(fileId);
    return entry ? entry.url : null;
  }, []);

  // Ensure the URL for a custom music file is available. If not present in memory,
  // try to load the blob from IndexedDB, create an object URL and cache it.
  const ensureCustomMusicUrl = useCallback(async (fileId) => {
    const entry = fileStorageRef.current.get(fileId);
    if (entry && entry.url) return entry.url;
    try {
      const blob = await getFileBlob(fileId);
      if (blob) {
        const url = URL.createObjectURL(blob);
        fileStorageRef.current.set(fileId, { blob, url });
        return url;
      }
    } catch (err) {
      console.warn('Failed to load blob for', fileId, err);
    }
    return null;
  }, []);

  const deleteCustomMusic = useCallback((fileId) => {
    setCustomMusicFiles(prev => prev.filter(file => file.id !== fileId));
    const entry = fileStorageRef.current.get(fileId);
    if (entry && entry.url) {
      try { URL.revokeObjectURL(entry.url); } catch (e) { /* ignore */ }
    }
    fileStorageRef.current.delete(fileId);
    // Remove blob from IndexedDB
    deleteFileBlob(fileId).catch(err => logger.warn('Failed to delete blob from IDB', err));
  }, []);

  const renameCustomMusic = useCallback((fileId, newName) => {
    if (!newName || typeof newName !== 'string') return;
    setCustomMusicFiles(prev => prev.map(f => f.id === fileId ? { ...f, name: newName } : f));
  }, []);

  const resetSettings = useCallback(() => {
    setAlarmSoundType('bell');
    setAlarmVolume(0.5);
    setRepeatEnabled(false);
    setWeatherEffectFavorites([]);
    setCustomMusicFiles([]);
    // Revoke object URLs and clear in-memory map
    for (const entry of fileStorageRef.current.values()) {
      if (entry && entry.url) {
        try { URL.revokeObjectURL(entry.url); } catch (e) { /* ignore */ }
      }
    }
    fileStorageRef.current.clear();
    // Clear IndexedDB store
    clearAllFileBlobs().catch(err => logger.warn('Failed to clear IDB store', err));
  }, []);

  return {
    // Sound settings
    alarmSoundType,
    setAlarmSoundType,
    alarmVolume,
    setAlarmVolume,
    
    // UI preferences
    repeatEnabled,
    setRepeatEnabled,
    weatherEffect,
    setWeatherEffect,
    weatherEffectFavorites,
    setWeatherEffectFavorites,
    weatherConfig,
    setWeatherConfig,
    
    // Ambient sound settings
    ambientSoundType,
    setAmbientSoundType,
    ambientVolume,
    setAmbientVolume,
    
    // Custom music files
    customMusicFiles,
    uploadCustomMusic,
    deleteCustomMusic,
    renameCustomMusic,
    getCustomMusicUrl,
    ensureCustomMusicUrl,
    
    resetSettings,
  };
};

export default useSettings;
