import { useRef, useEffect, useCallback } from 'react';
import { logger } from '../utils/logger';

const FADE_TICK_MS = 50;

/**
 * Ramp an element's volume to `to` over `ms`, then call `onDone`.
 * Returns a cancel function; cancelling leaves the volume where it is.
 */
export function fadeVolume(audio, to, ms, onDone) {
  const from = audio.volume;
  const startedAt = Date.now();
  const id = setInterval(() => {
    const progress = Math.min(1, (Date.now() - startedAt) / ms);
    try {
      audio.volume = Math.max(0, Math.min(1, from + (to - from) * progress));
    } catch (e) { /* volume is read-only on some mobile browsers */ }
    if (progress >= 1) {
      clearInterval(id);
      if (onDone) onDone();
    }
  }, FADE_TICK_MS);
  return () => clearInterval(id);
}

/**
 * Custom hook for sound management (alarm and ambient sounds)
 * @param {Object} options - Sound options
 * @returns {Object} Sound controls
 */
export const useSound = ({
  alarmType = 'bell',
  alarmVolume = 0.5,
  ambientType = 'None',
  ambientVolume = 0.3
} = {}) => {
  const ambientAudioRef = useRef(null);
  // Fade on the main element, and the copy of the previous track that fades out during a crossfade
  const cancelFadeRef = useRef(null);
  const outgoingRef = useRef(null);

  const cancelFade = useCallback(() => {
    if (cancelFadeRef.current) {
      cancelFadeRef.current();
      cancelFadeRef.current = null;
    }
  }, []);

  const releaseOutgoing = useCallback(() => {
    const outgoing = outgoingRef.current;
    if (!outgoing) return;
    outgoingRef.current = null;
    outgoing.cancelFade?.();
    outgoing.audio.pause();
    outgoing.audio.removeAttribute('src');
  }, []);

  // Initialize audio objects
  useEffect(() => {
    ambientAudioRef.current = new Audio();
    ambientAudioRef.current.loop = true;

    return () => {
      cancelFade();
      releaseOutgoing();
      if (ambientAudioRef.current) {
        ambientAudioRef.current.pause();
        ambientAudioRef.current.src = '';
      }
    };
  }, [cancelFade, releaseOutgoing]);

  // Play alarm sound using Web Audio API
  const playAlarm = useCallback(() => {
    if (alarmType === 'silent') return;

    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(alarmVolume, ctx.currentTime);

      if (alarmType === 'bell') {
        osc.frequency.value = 800;
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } else if (alarmType === 'chime') {
        // First chime
        osc.frequency.value = 600;
        gain.gain.setValueAtTime(alarmVolume * 0.7, ctx.currentTime);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.2);

        // Second chime
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.frequency.value = 900;
        gain2.gain.setValueAtTime(alarmVolume, ctx.currentTime + 0.2);
        osc2.start(ctx.currentTime + 0.2);
        osc2.stop(ctx.currentTime + 0.5);
      }
    } catch (error) {
      logger.error('Error playing alarm sound:', error);
    }
  }, [alarmType, alarmVolume]);

  // Keep the previous track audible on a separate element while it fades out
  const fadeOutCurrentTrack = useCallback((fadeMs) => {
    const main = ambientAudioRef.current;
    if (!main || main.paused || !main.currentSrc) return;
    releaseOutgoing();

    const audio = new Audio(main.currentSrc);
    audio.loop = main.loop;
    audio.volume = main.volume;
    const position = main.currentTime;
    const seek = () => {
      try { audio.currentTime = position; } catch (e) { /* not seekable yet */ }
    };
    if (audio.readyState >= 1) seek();
    else audio.addEventListener('loadedmetadata', seek, { once: true });

    const outgoing = { audio, cancelFade: null };
    outgoingRef.current = outgoing;
    audio.play().catch(() => {});
    outgoing.cancelFade = fadeVolume(audio, 0, fadeMs, () => {
      if (outgoingRef.current === outgoing) releaseOutgoing();
    });
  }, [releaseOutgoing]);

  // Start ambient sound. `fadeMs` crossfades from whatever is playing now.
  const startAmbient = useCallback((soundFile, options = {}) => {
    if (!soundFile) return;

    try {
      if (!ambientAudioRef.current) return;
      const main = ambientAudioRef.current;
      const fadeMs = options.fadeMs > 0 ? options.fadeMs : 0;
      cancelFade();
      if (fadeMs) fadeOutCurrentTrack(fadeMs);
      else releaseOutgoing();

      const shouldLoop = options.loop !== false;
      main.loop = shouldLoop;
      main.src = soundFile;
      main.volume = fadeMs ? 0 : ambientVolume;
      main.play().catch(e => {
        logger.info('Ambient audio play blocked:', e);
      });
      if (fadeMs) {
        cancelFadeRef.current = fadeVolume(main, ambientVolume, fadeMs, () => { cancelFadeRef.current = null; });
      }
    } catch (error) {
      logger.error('Error starting ambient sound:', error);
    }
  }, [ambientVolume, cancelFade, fadeOutCurrentTrack, releaseOutgoing]);

  // Stop ambient sound, optionally fading it out first
  const stopAmbient = useCallback((options = {}) => {
    try {
      cancelFade();
      const main = ambientAudioRef.current;
      const fadeMs = options && options.fadeMs > 0 ? options.fadeMs : 0;
      if (fadeMs && main && !main.paused) {
        fadeOutCurrentTrack(fadeMs);
      } else {
        releaseOutgoing();
      }
      if (main) {
        main.pause();
        main.currentTime = 0;
        main.volume = ambientVolume;
      }
    } catch (error) {
      logger.error('Error stopping ambient sound:', error);
    }
  }, [ambientVolume, cancelFade, fadeOutCurrentTrack, releaseOutgoing]);

  // Update ambient volume
  useEffect(() => {
    cancelFade();
    if (ambientAudioRef.current) {
      ambientAudioRef.current.volume = ambientVolume;
    }
  }, [ambientVolume, cancelFade]);

  return {
    playAlarm,
    startAmbient,
    stopAmbient,
    ambientAudioRef
  };
};