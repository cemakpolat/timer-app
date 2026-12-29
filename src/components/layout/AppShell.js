import React from 'react';
import { ModalProvider } from '../../context/ModalContext';
import { ToastProvider } from '../../context/ToastContext';
import AppStyles from './AppStyles';
import LiveRegion from '../LiveRegion';

// Outer app container: page background, crossfading media layers, providers and global styles.
export default function AppShell({ background, textColor, effectiveTheme, isMusicFooterVisible, backgroundMedia, children }) {
  const { renderBackgroundLayer, currentBackgroundLayer, incomingBackgroundLayer } = backgroundMedia;

  return (
    <div
      className="app-container"
      style={{
        minHeight: '100vh',
        background,
        color: textColor,
        padding: '20px',
        paddingBottom: isMusicFooterVisible ? '72px' : '20px',
        fontFamily: 'system-ui',
        transition: 'color 0.3s ease-in-out',
        position: 'relative',
        zIndex: 1,
      }}
    >
      {renderBackgroundLayer(currentBackgroundLayer, 'background-current')}
      {renderBackgroundLayer(incomingBackgroundLayer, 'background-incoming', true)}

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
