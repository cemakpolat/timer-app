import { DEFAULT_SLIDE_TRANSITION, normalizeSlideTransition } from '../../utils/slideTransitions';

const REDUCED_MOTION_PROFILE = {
  key: 'reduced-fade',
  durationMs: 420,
  easing: 'ease-out',
  incomingHiddenTransform: 'none',
  outgoingHiddenTransform: 'none',
  incomingHiddenFilter: 'none',
  outgoingHiddenFilter: 'none',
  incomingHiddenClipPath: 'inset(0% round 0px)',
  outgoingHiddenClipPath: 'inset(0% round 0px)',
  visibleTransform: 'none',
  visibleFilter: 'none',
  visibleClipPath: 'inset(0% round 0px)',
};

const SLIDE_TRANSITION_PROFILES = {
  fade: {
    key: 'fade',
    durationMs: 1600,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  dissolve: {
    key: 'dissolve',
    durationMs: 2200,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'dip-neutral': {
    key: 'dip-neutral',
    durationMs: 1900,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'brightness(0.9) contrast(0.95)',
    outgoingHiddenFilter: 'brightness(0.9) contrast(0.95)',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'luma-fade': {
    key: 'luma-fade',
    durationMs: 2000,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'brightness(0.95)',
    outgoingHiddenFilter: 'brightness(0.95)',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'blur-blend': {
    key: 'blur-blend',
    durationMs: 1900,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'blur(6px)',
    outgoingHiddenFilter: 'blur(4px)',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'zoom-in-soft': {
    key: 'zoom-in-soft',
    durationMs: 1700,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1.04)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'zoom-out-soft': {
    key: 'zoom-out-soft',
    durationMs: 1700,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(0.96)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'drift-up-soft': {
    key: 'drift-up-soft',
    durationMs: 1650,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 18px, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, -10px, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'drift-side-soft': {
    key: 'drift-side-soft',
    durationMs: 1650,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(18px, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(-10px, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'contrast-soft': {
    key: 'contrast-soft',
    durationMs: 1700,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'contrast(0.82) saturate(0.82)',
    outgoingHiddenFilter: 'contrast(0.88) saturate(0.88)',
    incomingHiddenClipPath: 'inset(0% round 0px)',
    outgoingHiddenClipPath: 'inset(0% round 0px)',
  },
  'mask-soft': {
    key: 'mask-soft',
    durationMs: 2200,
    easing: 'ease-out',
    incomingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    outgoingHiddenTransform: 'translate3d(0, 0, 0) scale(1)',
    incomingHiddenFilter: 'none',
    outgoingHiddenFilter: 'none',
    incomingHiddenClipPath: 'inset(16% round 28px)',
    outgoingHiddenClipPath: 'inset(8% round 18px)',
  },
};

const withVisibleState = (profile) => ({
  ...profile,
  visibleTransform: 'translate3d(0, 0, 0) scale(1)',
  visibleFilter: 'none',
  visibleClipPath: 'inset(0% round 0px)',
});

export const getSlideTransitionProfile = (transition, prefersReducedMotion, currentLayerType = 'none', incomingLayerType = 'none') => {
  if (prefersReducedMotion) {
    return REDUCED_MOTION_PROFILE;
  }

  const normalized = normalizeSlideTransition(transition);
  if (normalized === 'adaptive-soft') {
    if (currentLayerType === 'image' && incomingLayerType === 'video') {
      return withVisibleState(SLIDE_TRANSITION_PROFILES['dip-neutral']);
    }

    if (currentLayerType === 'video' && incomingLayerType === 'image') {
      return withVisibleState(SLIDE_TRANSITION_PROFILES['luma-fade']);
    }

    if (currentLayerType === 'video' && incomingLayerType === 'video') {
      return withVisibleState(SLIDE_TRANSITION_PROFILES.fade);
    }

    return withVisibleState(SLIDE_TRANSITION_PROFILES.dissolve);
  }

  return withVisibleState(SLIDE_TRANSITION_PROFILES[normalized] || SLIDE_TRANSITION_PROFILES[DEFAULT_SLIDE_TRANSITION]);
};

export const getBackgroundLayerTransitionStyle = ({ layerVisible, isIncoming, profile, noTransition = false }) => {
  // noTransition suppresses CSS animation for the atomic slot-swap at the end
  // of a crossfade so the current-layer div doesn't re-animate 0→1.
  const transition = noTransition ? 'none' : [
    `opacity ${profile.durationMs}ms ${profile.easing}`,
    `transform ${profile.durationMs}ms ${profile.easing}`,
    `filter ${profile.durationMs}ms ${profile.easing}`,
    `clip-path ${profile.durationMs}ms ${profile.easing}`,
  ].join(', ');

  return {
    opacity: layerVisible ? 1 : 0,
    transform: layerVisible
      ? profile.visibleTransform
      : (isIncoming ? profile.incomingHiddenTransform : profile.outgoingHiddenTransform),
    filter: layerVisible
      ? profile.visibleFilter
      : (isIncoming ? profile.incomingHiddenFilter : profile.outgoingHiddenFilter),
    clipPath: layerVisible
      ? profile.visibleClipPath
      : (isIncoming ? profile.incomingHiddenClipPath : profile.outgoingHiddenClipPath),
    transition,
    willChange: 'opacity, transform, filter, clip-path',
  };
};
