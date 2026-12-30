import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useBackgroundImages from '../../hooks/useBackgroundImages';
import useSlideSets from '../../hooks/useSlideSets';
import useBackgroundVideos from '../../hooks/useBackgroundVideos';
import useBackgroundTransitionLayers from '../../hooks/useBackgroundTransitionLayers';
import { DEFAULT_SLIDE_TRANSITION, normalizeSlideTransition } from '../../utils/slideTransitions';
import { getBackgroundLayerTransitionStyle, getSlideTransitionProfile } from './slideTransitionProfiles';
import usePrefersReducedMotion from '../../hooks/usePrefersReducedMotion';

/**
 * Background images, videos and slide sets, plus the crossfading background
 * layers rendered behind the app.
 */
const noopRelease = () => {};

/**
 * `phaseBackdrop` ({ type: 'image' | 'video', src }) is a shared Focus Room phase backdrop.
 * It is rendered on its own crossfading layers above the user's media so the user's
 * own (ref-counted, revocable) background URLs are never released by a room phase.
 */
export default function useBackgroundMedia({ phaseBackdrop = null } = {}) {
  // Use background images hook
  const images = useBackgroundImages();
  const {
    selectedBackgroundId,
    setSelectedBackgroundId,
    getBackgroundImageUrl,
    releaseBackgroundImageUrl,
  } = images;

  // Slide set / slideshow
  const slides = useSlideSets();
  const {
    slideSets,
    activeSlideSetId,
    setActiveSlideSetId,
    getActiveSlideSet,
  } = slides;

  // Background videos
  const videos = useBackgroundVideos();
  const {
    selectedVideoId,
    getBackgroundVideoUrl,
    releaseBackgroundVideoUrl,
  } = videos;

  // Resolve video URL whenever selectedVideoId changes
  const [videoBackgroundUrl, setVideoBackgroundUrl] = useState(null);
  const [videoBackgroundAssetId, setVideoBackgroundAssetId] = useState(null);
  const [videoAudioEnabled, setVideoAudioEnabled] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('timer-app-video-audio-enabled') || 'false') === true;
    } catch (_) {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('timer-app-video-audio-enabled', JSON.stringify(videoAudioEnabled));
    } catch (_) {}
  }, [videoAudioEnabled]);

  // Loop-fade settings for background videos (persisted to localStorage).
  // enabled: whether the loop-point fade is active.
  // color:   the color that shows through when the video fades out.
  // opacity: how deep the fade goes (0 = no fade, 1 = fully transparent → solid color).
  const [videoLoopFade, setVideoLoopFade] = useState(() => {
    try {
      const stored = localStorage.getItem('timer-app-video-loop-fade');
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          enabled: parsed.enabled !== false,
          color: typeof parsed.color === 'string' ? parsed.color : '#000000',
          opacity: typeof parsed.opacity === 'number' ? Math.max(0, Math.min(1, parsed.opacity)) : 0.85,
          duration: typeof parsed.duration === 'number' ? Math.max(100, Math.min(3000, parsed.duration)) : 800,
        };
      }
    } catch (_) { /* ignore parse errors */ }
    return { enabled: true, color: '#000000', opacity: 0.85, duration: 800 };
  });
  const videoLoopFadeRef = useRef(videoLoopFade);
  useEffect(() => {
    videoLoopFadeRef.current = videoLoopFade;
    try { localStorage.setItem('timer-app-video-loop-fade', JSON.stringify(videoLoopFade)); } catch (_) {}
  }, [videoLoopFade]);
  useEffect(() => {
    let cancelled = false;

    if (!selectedVideoId || selectedVideoId === 'None') {
      setVideoBackgroundUrl(null);
      setVideoBackgroundAssetId(null);
      return undefined;
    }

    getBackgroundVideoUrl(selectedVideoId)
      .then((url) => {
        if (cancelled) {
          if (url) {
            releaseBackgroundVideoUrl(selectedVideoId);
          }
          return;
        }

        setVideoBackgroundUrl(url || null);
        setVideoBackgroundAssetId(url ? selectedVideoId : null);
      })
      .catch(() => {
        if (!cancelled) {
          setVideoBackgroundUrl(null);
          setVideoBackgroundAssetId(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [getBackgroundVideoUrl, releaseBackgroundVideoUrl, selectedVideoId]);

  const ensureBackgroundVideoLoop = useCallback((videoElement, shouldLoop = true, shouldMute = true) => {
    if (!videoElement) {
      return;
    }

    videoElement.loop = shouldLoop;
    videoElement.defaultMuted = shouldMute;
    videoElement.muted = shouldMute;
    videoElement.playsInline = true;

    if (videoElement.ended) {
      videoElement.currentTime = 0;
    }

    if (videoElement.paused) {
      videoElement.play().catch(() => {
        if (!shouldMute) {
          // Unmuted autoplay can be blocked; retry muted so the background still plays.
          videoElement.defaultMuted = true;
          videoElement.muted = true;
          videoElement.play().catch(() => {});
        }
      });
    }
  }, []);

  useEffect(() => {
    if (!selectedVideoId || selectedVideoId === 'None') {
      return;
    }

    if (selectedBackgroundId && selectedBackgroundId !== 'None') {
      setSelectedBackgroundId('None');
    }

    if (activeSlideSetId) {
      setActiveSlideSetId(null);
    }
  }, [
    activeSlideSetId,
    selectedBackgroundId,
    selectedVideoId,
    setActiveSlideSetId,
    setSelectedBackgroundId,
  ]);


  // Track the current slide index and URL for the active slide set
  const currentSlideIndexRef = useRef(0);
  const [slideshowImageUrl, setSlideshowImageUrl] = useState(null);
  const [slideshowImageAssetId, setSlideshowImageAssetId] = useState(null);
  const [slideshowVideoUrl, setSlideshowVideoUrl] = useState(null);
  const [slideshowVideoAssetId, setSlideshowVideoAssetId] = useState(null);
  const slideshowTimerRef = useRef(null);
  const activeSlideSetRef = useRef(null);
  const advanceSlideRef = useRef(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  // Slideshow effect: advance slides on interval whenever a slide set is active
  useEffect(() => {
    const activeSet = getActiveSlideSet();
    activeSlideSetRef.current = activeSet;
    let cancelled = false;

    // Clear any running timer first
    if (slideshowTimerRef.current) {
      clearTimeout(slideshowTimerRef.current);
      slideshowTimerRef.current = null;
    }

    if (!activeSet || activeSet.mediaItems.length === 0) {
      setSlideshowImageUrl(null);
      setSlideshowImageAssetId(null);
      setSlideshowVideoUrl(null);
      setSlideshowVideoAssetId(null);
      advanceSlideRef.current = null;
      return;
    }

    const showSlide = async (idx) => {
      const liveSet = activeSlideSetRef.current;
      if (!liveSet || liveSet.mediaItems.length === 0) {
        return;
      }

      const slideIndex = idx % liveSet.mediaItems.length;
      const mediaItem = liveSet.mediaItems[slideIndex];
      currentSlideIndexRef.current = slideIndex;

      try {
        if (mediaItem.type === 'video') {
          const url = await getBackgroundVideoUrl(mediaItem.assetId);

          if (cancelled) {
            if (url) {
              releaseBackgroundVideoUrl(mediaItem.assetId);
            }
            return;
          }

          setSlideshowVideoUrl(url || null);
          setSlideshowVideoAssetId(url ? mediaItem.assetId : null);
          setSlideshowImageUrl(null);
          setSlideshowImageAssetId(null);

          // Video slides advance on ended event, not by interval timer.
          if (slideshowTimerRef.current) {
            clearTimeout(slideshowTimerRef.current);
            slideshowTimerRef.current = null;
          }
        } else {
          const url = await getBackgroundImageUrl(mediaItem.assetId);

          if (cancelled) {
            if (url) {
              releaseBackgroundImageUrl(mediaItem.assetId);
            }
            return;
          }

          setSlideshowImageUrl(url || null);
          setSlideshowImageAssetId(url ? mediaItem.assetId : null);
          setSlideshowVideoUrl(null);
          setSlideshowVideoAssetId(null);

          // Image slides still use configured interval.
          if (slideshowTimerRef.current) {
            clearTimeout(slideshowTimerRef.current);
          }

          slideshowTimerRef.current = setTimeout(() => {
            const nextIndex = (slideIndex + 1) % liveSet.mediaItems.length;
            showSlide(nextIndex);
          }, (liveSet.intervalSec || 5) * 1000);
        }
      } catch {
        if (!cancelled) {
          setSlideshowImageUrl(null);
          setSlideshowImageAssetId(null);
          setSlideshowVideoUrl(null);
          setSlideshowVideoAssetId(null);
        }
      }
    };

    const goToNextSlide = () => {
      const liveSet = activeSlideSetRef.current;
      if (!liveSet || liveSet.mediaItems.length === 0) {
        return;
      }

      if (slideshowTimerRef.current) {
        clearTimeout(slideshowTimerRef.current);
        slideshowTimerRef.current = null;
      }

      const nextIndex = (currentSlideIndexRef.current + 1) % liveSet.mediaItems.length;
      showSlide(nextIndex);
    };

    advanceSlideRef.current = goToNextSlide;

    showSlide(0);
    currentSlideIndexRef.current = 0;

    return () => {
      cancelled = true;

      if (slideshowTimerRef.current) {
        clearTimeout(slideshowTimerRef.current);
        slideshowTimerRef.current = null;
      }

      advanceSlideRef.current = null;
      activeSlideSetRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeSlideSetId,
    getActiveSlideSet,
    getBackgroundImageUrl,
    getBackgroundVideoUrl,
    releaseBackgroundImageUrl,
    releaseBackgroundVideoUrl,
  ]);

  // State to hold the currently loaded background image URL
  const [backgroundImageUrl, setBackgroundImageUrl] = useState(null);
  const [backgroundImageAssetId, setBackgroundImageAssetId] = useState(null);

  // Load background image URL when selectedBackgroundId changes
  useEffect(() => {
    let cancelled = false;

    const loadBackgroundImage = async () => {
      if (selectedBackgroundId === 'None' || !selectedBackgroundId) {
        setBackgroundImageUrl(null);
        setBackgroundImageAssetId(null);
      } else {
        try {
          const url = await getBackgroundImageUrl(selectedBackgroundId);

          if (cancelled) {
            if (url) {
              releaseBackgroundImageUrl(selectedBackgroundId);
            }
            return;
          }

          setBackgroundImageUrl(url);
          setBackgroundImageAssetId(url ? selectedBackgroundId : null);
        } catch (error) {
          console.error('Failed to load background image:', error);
          if (!cancelled) {
            setBackgroundImageUrl(null);
            setBackgroundImageAssetId(null);
          }
        }
      }
    };

    loadBackgroundImage();
    return () => {
      cancelled = true;
    };
  }, [getBackgroundImageUrl, releaseBackgroundImageUrl, selectedBackgroundId]);

  const activeSlideTransition = useMemo(() => {
    if (!activeSlideSetId) {
      return DEFAULT_SLIDE_TRANSITION;
    }

    const set = slideSets.find((item) => item.id === activeSlideSetId);
    return normalizeSlideTransition(set?.transition);
  }, [activeSlideSetId, slideSets]);

  const activeTransitionTimingProfile = useMemo(() => (
    getSlideTransitionProfile(activeSlideTransition, prefersReducedMotion)
  ), [activeSlideTransition, prefersReducedMotion]);

  const {
    currentBackgroundLayer,
    incomingBackgroundLayer,
    setIncomingBackgroundReady,
    currentBackgroundLayerRef,
    incomingBackgroundLayerRef,
  } = useBackgroundTransitionLayers({
    backgroundImageUrl,
    backgroundImageAssetId,
    videoBackgroundUrl,
    videoBackgroundAssetId,
    slideshowImageUrl,
    slideshowImageAssetId,
    slideshowVideoUrl,
    slideshowVideoAssetId,
    releaseBackgroundImageUrl,
    releaseBackgroundVideoUrl,
    crossfadeMs: activeTransitionTimingProfile.durationMs,
  });

  const phaseTransitionProfile = useMemo(() => (
    getSlideTransitionProfile(DEFAULT_SLIDE_TRANSITION, prefersReducedMotion)
  ), [prefersReducedMotion]);

  const phaseImageUrl = phaseBackdrop?.type === 'image' ? phaseBackdrop.src : null;
  const phaseVideoUrl = phaseBackdrop?.type === 'video' ? phaseBackdrop.src : null;
  const phaseLayers = useBackgroundTransitionLayers({
    backgroundImageUrl: phaseImageUrl,
    backgroundImageAssetId: null,
    videoBackgroundUrl: phaseVideoUrl,
    videoBackgroundAssetId: null,
    slideshowImageUrl: null,
    slideshowImageAssetId: null,
    slideshowVideoUrl: null,
    slideshowVideoAssetId: null,
    releaseBackgroundImageUrl: noopRelease,
    releaseBackgroundVideoUrl: noopRelease,
    crossfadeMs: phaseTransitionProfile.durationMs,
  });
  const {
    incomingBackgroundLayerRef: phaseIncomingLayerRef,
    setIncomingBackgroundReady: setPhaseIncomingReady,
  } = phaseLayers;

  const activeTransitionProfile = useMemo(() => (
    getSlideTransitionProfile(
      activeSlideTransition,
      prefersReducedMotion,
      currentBackgroundLayer?.type,
      incomingBackgroundLayer?.type,
    )
  ), [
    activeSlideTransition,
    currentBackgroundLayer?.type,
    incomingBackgroundLayer?.type,
    prefersReducedMotion,
  ]);

  // Per-video loop-fade state tracked without React re-renders.
  // Each looping background video fades to transparent briefly at its loop point
  // so the cut from end→start is invisible rather than a hard jump.
  const videoLoopStateMap = useRef(new WeakMap());
  const handleVideoLoopFade = useCallback((e) => {
    const settings = videoLoopFadeRef.current;
    if (!settings.enabled) {
      return;
    }

    const video = e.currentTarget;
    if (!video.duration || isNaN(video.duration) || video.duration < 2.0) {
      return;
    }

    let state = videoLoopStateMap.current.get(video);
    if (!state) {
      state = { isFading: false };
      videoLoopStateMap.current.set(video, state);
    }

    const timeLeft = video.duration - video.currentTime;
    // minOpacity: how transparent the video gets at the loop point.
    // settings.opacity=1 → fully transparent; settings.opacity=0 → no change.
    const minOpacity = (1 - settings.opacity).toString();

    if (timeLeft < 0.9 && !state.isFading) {
      state.isFading = true;
      video.style.opacity = minOpacity;
    } else if (video.currentTime < 0.5 && state.isFading) {
      state.isFading = false;
      video.style.opacity = '1';
    }
  }, []);  // videoLoopFadeRef is a stable ref — no dep needed

  const renderBackgroundLayer = useCallback((layer, key, isIncoming = false, options = {}) => {
    if (!layer || layer.type === 'none' || !layer.src) {
      return null;
    }

    const isPhaseLayer = Boolean(options.phase);
    const transitionStyle = getBackgroundLayerTransitionStyle({
      layerVisible: Boolean(layer.visible),
      isIncoming,
      profile: isPhaseLayer ? phaseTransitionProfile : activeTransitionProfile,
      noTransition: Boolean(layer.noTransition),
    });

    const isSlideSetVideoLayer = Boolean(
      !isPhaseLayer
      && activeSlideSetId
      && slideshowVideoUrl
      && layer.type === 'video'
      && layer.src === slideshowVideoUrl
    );

    if (layer.type === 'image') {
      return (
        <div
          key={key}
          className="app-background-layer"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundImage: `url(${layer.src})`,
            backgroundPosition: 'center',
            backgroundSize: 'cover',
            backgroundRepeat: 'no-repeat',
            ...transitionStyle,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        />
      );
    }

    // Wrap the video in a div so the crossfade transitionStyle (opacity, transform,
    // filter, clip-path) lives on the wrapper, and the inner video element can
    // independently manage its own opacity for the smooth loop-point fade — without
    // the two animation systems fighting over the same CSS property.
    // The wrapper's backgroundColor shows through when the inner video fades out.
    const loopFadeSettings = videoLoopFadeRef.current;
    // Phase videos stay muted so they never compete with the phase's sound.
    const shouldMuteVideoLayer = isPhaseLayer || isIncoming || !videoAudioEnabled;
    const wrapperBg = (!isSlideSetVideoLayer && loopFadeSettings.enabled)
      ? loopFadeSettings.color
      : undefined;
    return (
      <div
        key={key}
        className="app-background-layer"
        style={{
          position: 'fixed',
          inset: 0,
          overflow: 'hidden',
          backgroundColor: wrapperBg,
          ...transitionStyle,
          zIndex: 0,
          pointerEvents: 'none',
        }}
      >
        <video
          autoPlay
          muted={shouldMuteVideoLayer}
          defaultMuted={shouldMuteVideoLayer}
          loop={!isSlideSetVideoLayer}
          playsInline
          preload="auto"
          onLoadedMetadata={(e) => {
            ensureBackgroundVideoLoop(e.currentTarget, !isSlideSetVideoLayer, shouldMuteVideoLayer);
          }}
          onCanPlay={(e) => {
            ensureBackgroundVideoLoop(e.currentTarget, !isSlideSetVideoLayer, shouldMuteVideoLayer);

            if (
              isIncoming
              && isPhaseLayer
              && phaseIncomingLayerRef.current
              && phaseIncomingLayerRef.current.type === 'video'
              && phaseIncomingLayerRef.current.src === layer.src
            ) {
              setPhaseIncomingReady(true);
            } else if (
              isIncoming
              && !isPhaseLayer
              && incomingBackgroundLayerRef.current
              && incomingBackgroundLayerRef.current.type === 'video'
              && incomingBackgroundLayerRef.current.src === layer.src
            ) {
              setIncomingBackgroundReady(true);
            }
          }}
          onEnded={() => {
            if (
              isSlideSetVideoLayer
              && layer.visible
              && currentBackgroundLayerRef.current
              && currentBackgroundLayerRef.current.type === 'video'
              && currentBackgroundLayerRef.current.src === layer.src
            ) {
              advanceSlideRef.current?.();
            }
          }}
          onTimeUpdate={!isSlideSetVideoLayer ? handleVideoLoopFade : undefined}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            // Separate from the crossfade opacity on the parent div.
            // handleVideoLoopFade drives this directly via DOM to avoid re-renders.
            opacity: 1,
            transition: `opacity ${videoLoopFadeRef.current.duration}ms ease-in-out`,
          }}
          src={layer.src}
        />
      </div>
    );
  }, [
    activeSlideSetId,
    currentBackgroundLayerRef,
    ensureBackgroundVideoLoop,
    handleVideoLoopFade,
    incomingBackgroundLayerRef,
    setIncomingBackgroundReady,
    slideshowVideoUrl,
    videoAudioEnabled,
    activeTransitionProfile,
    phaseIncomingLayerRef,
    phaseTransitionProfile,
    setPhaseIncomingReady,
  ]);

  return {
    images,
    slides,
    videos,
    videoLoopFade,
    setVideoLoopFade,
    videoAudioEnabled,
    setVideoAudioEnabled,
    currentBackgroundLayer,
    incomingBackgroundLayer,
    phaseBackgroundLayer: phaseLayers.currentBackgroundLayer,
    incomingPhaseBackgroundLayer: phaseLayers.incomingBackgroundLayer,
    renderBackgroundLayer,
  };
}
