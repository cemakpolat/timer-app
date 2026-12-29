import React from 'react';
import { ModalProvider } from '../../context/ModalContext';
import { ToastProvider } from '../../context/ToastContext';
import AppStyles from './AppStyles';
import LiveRegion from '../LiveRegion';
import { getBackdropScrim } from '../../utils/colorContrast';

const isLayerShown = (layer) => Boolean(layer && layer.type !== 'none' && layer.src && layer.visible);

// Outer app container: page background, crossfading media layers, providers and global styles.
export default function AppShell({ background, isSceneBackground = false, textColor, effectiveTheme, isMusicFooterVisible, backgroundMedia, children }) {
  const { renderBackgroundLayer, currentBackgroundLayer, incomingBackgroundLayer } = backgroundMedia;
  const hasMedia = isLayerShown(currentBackgroundLayer) || isLayerShown(incomingBackgroundLayer);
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
        paddingBottom: isMusicFooterVisible ? '72px' : '20px',
        transition: 'color 0.3s ease-in-out',
        position: 'relative',
        zIndex: 1,
      }}
    >
      {renderBackgroundLayer(currentBackgroundLayer, 'background-current')}
      {renderBackgroundLayer(incomingBackgroundLayer, 'background-incoming', true)}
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
