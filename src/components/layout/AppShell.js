import React, { useEffect, useRef, useState } from 'react';
import { ModalProvider } from '../../context/ModalContext';
import { ToastProvider } from '../../context/ToastContext';
import AppStyles from './AppStyles';
import LiveRegion from '../LiveRegion';
import { getBackdropScrim } from '../../utils/colorContrast';

const isLayerShown = (layer) => Boolean(layer && layer.type !== 'none' && layer.src && layer.visible);

const SCENE_FADE_MS = 1400;

// When a scene (e.g. a Focus Room phase) changes the page gradient, the previous
// gradient fades out over the new one so phases blend instead of cutting.
function SceneFadeOut({ background, isSceneBackground }) {
  const previousRef = useRef({ background, isSceneBackground });
  const [fading, setFading] = useState(null);

  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = { background, isSceneBackground };
    if (previous.background === background || !(previous.isSceneBackground || isSceneBackground)) return undefined;
    setFading({ background: previous.background, id: Date.now() });
    const timeoutId = setTimeout(() => setFading(null), SCENE_FADE_MS);
    return () => clearTimeout(timeoutId);
  }, [background, isSceneBackground]);

  if (!fading || !fading.background) return null;
  return <div key={fading.id} aria-hidden="true" className="ff-scene-fade" style={{ background: fading.background }} />;
}

// Outer app container: page background, crossfading media layers, providers and global styles.
export default function AppShell({ background, isSceneBackground = false, textColor, effectiveTheme, isMusicFooterVisible, backgroundMedia, children }) {
  const {
    renderBackgroundLayer,
    currentBackgroundLayer,
    incomingBackgroundLayer,
    phaseBackgroundLayer,
    incomingPhaseBackgroundLayer,
  } = backgroundMedia;
  const hasMedia = [currentBackgroundLayer, incomingBackgroundLayer, phaseBackgroundLayer, incomingPhaseBackgroundLayer].some(isLayerShown);
  const scrim = getBackdropScrim({
    textColor,
    sceneBackground: isSceneBackground ? background : null,
    hasMedia,
  });

  return (
    <div
      className="app-container"
      style={{
        minHeight: '100vh',
        background,
        color: textColor,
        paddingBottom: isMusicFooterVisible ? 'calc(var(--ff-mini-player-height, 56px) + 16px)' : '20px',
        transition: 'color 0.3s ease-in-out',
        position: 'relative',
        zIndex: 1,
      }}
    >
      <SceneFadeOut background={background} isSceneBackground={isSceneBackground} />
      {renderBackgroundLayer(currentBackgroundLayer, 'background-current')}
      {renderBackgroundLayer(incomingBackgroundLayer, 'background-incoming', true)}
      {renderBackgroundLayer(phaseBackgroundLayer, 'background-phase-current', false, { phase: true })}
      {renderBackgroundLayer(incomingPhaseBackgroundLayer, 'background-phase-incoming', true, { phase: true })}
      {!hasMedia && !isSceneBackground && <div aria-hidden="true" className="ff-glow-layer" />}
      {scrim && (
        <div
          aria-hidden="true"
          data-testid="backdrop-scrim"
          style={{ position: 'fixed', inset: 0, background: scrim, zIndex: 0, pointerEvents: 'none' }}
        />
      )}

      <ModalProvider theme={effectiveTheme}>
      <ToastProvider theme={effectiveTheme}>
      <AppStyles />
      <LiveRegion />
      {children}
      </ToastProvider>
      </ModalProvider>
    </div>
  );
}
