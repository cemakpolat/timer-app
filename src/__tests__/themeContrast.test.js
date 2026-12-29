import React from 'react';
import { render, screen } from '@testing-library/react';
import AppShell from '../components/layout/AppShell';
import { DEFAULT_THEMES } from '../features/settings/defaults';
import { SCENES } from '../features/timer/scenes';
import { COLOR_OPTIONS } from '../utils/constants';
import {
  MIN_TEXT_CONTRAST,
  blendColors,
  extractColors,
  getBackdropScrim,
  getContrastColor,
  getContrastRatio,
  getReadableTextColor,
  getScrimOpacity,
  getTextOpacity,
  getThemeSurfaces,
} from '../utils/colorContrast';

// Opacities the app passes to getTextOpacity() for text and icon colours
const SECONDARY_TEXT_OPACITIES = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.9];

const minContrastOn = (color, surfaces) => Math.min(...surfaces.map((surface) => (
  getContrastRatio(blendColors(color, surface), surface)
)));

describe.each(DEFAULT_THEMES.map((theme) => [theme.name, theme]))('built-in theme "%s"', (_name, theme) => {
  const surfaces = getThemeSurfaces(theme);

  it('has readable body text on its background and cards', () => {
    expect(minContrastOn(theme.text, surfaces)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });

  it('has readable text on its accent colour', () => {
    expect(getContrastRatio(getContrastColor(theme.accent), theme.accent)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });

  it.each(SECONDARY_TEXT_OPACITIES)('keeps secondary text at opacity %s readable', (opacity) => {
    expect(minContrastOn(getTextOpacity(theme, opacity), surfaces)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });
});

describe('colour contrast helpers', () => {
  it('only raises text opacities that would be unreadable', () => {
    const midnight = DEFAULT_THEMES.find((theme) => theme.name === 'Midnight');
    expect(getTextOpacity(midnight, 0.7)).toBe('rgba(255, 255, 255, 0.7)');
    expect(getTextOpacity(midnight, 0.3)).not.toBe('rgba(255, 255, 255, 0.3)');
    // Borders and fills stay faint
    expect(getTextOpacity(midnight, 0.1)).toBe('rgba(255, 255, 255, 0.1)');
  });

  it.each(COLOR_OPTIONS)('picks readable text for timer colour %s', (color) => {
    expect(getContrastRatio(getContrastColor(color), color)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });

  it.each(['#ffff00', '#7f7f7f', '#3b82f6', 'rgb(250, 200, 10)'])('picks readable text for custom accent %s', (color) => {
    expect(getContrastRatio(getContrastColor(color), blendColors(color, '#000000'))).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });

  it('replaces an unreadable custom text colour with black or white', () => {
    const custom = { bg: '#202020', card: '#2a2a2a', accent: '#ff0000', text: '#333333' };
    expect(getReadableTextColor(custom)).toBe('#ffffff');
    expect(getReadableTextColor({ ...custom, bg: '#fafafa', card: '#ffffff', text: '#eeeeee' })).toBe('#000000');
    expect(getReadableTextColor({ ...custom, text: '#e0e0e0' })).toBe('#e0e0e0');
  });

  it('sizes a scrim so text is readable over a gradient', () => {
    const gradient = 'linear-gradient(135deg, #FF6B35 0%, #F7931E 50%, #FDC830 100%)';
    const alpha = getScrimOpacity('#ffffff', [gradient], '#000000');
    expect(alpha).toBeGreaterThan(0);
    ['#FF6B35', '#F7931E', '#FDC830'].forEach((stop) => {
      expect(getContrastRatio('#ffffff', blendColors('#000000', stop, alpha))).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    });
    expect(getScrimOpacity('#ffffff', ['#000000'], '#000000')).toBe(0);
  });
});

describe('backdrop scrim', () => {
  const scenes = Object.values(SCENES).filter((scene) => scene.bg);

  it.each(scenes.map((scene) => [scene.name, scene.bg]))('keeps every theme\'s text readable over the %s scene', (_name, sceneBg) => {
    DEFAULT_THEMES.forEach((theme) => {
      const scrim = getBackdropScrim({ textColor: theme.text, sceneBackground: sceneBg, hasMedia: false });
      extractColors(sceneBg).forEach((stop) => {
        const backdrop = scrim ? blendColors(scrim, stop) : stop;
        expect(getContrastRatio(theme.text, backdrop), `${theme.name} on ${stop}`).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      });
    });
  });

  it('adds no scrim when the scene is already readable', () => {
    expect(getBackdropScrim({ textColor: '#ffffff', sceneBackground: SCENES.deepWork.bg, hasMedia: false })).toBeNull();
    expect(getBackdropScrim({ textColor: '#ffffff', sceneBackground: null, hasMedia: false })).toBeNull();
  });

  it('dims photos and videos towards the opposite of the text colour', () => {
    expect(getBackdropScrim({ textColor: '#ffffff', hasMedia: true })).toMatch(/^radial-gradient\(.*rgba\(0, 0, 0,/);
    expect(getBackdropScrim({ textColor: '#14532d', hasMedia: true })).toMatch(/rgba\(255, 255, 255,/);
  });
});

describe('AppShell backdrop scrim', () => {
  const renderShell = (layer, props = {}) => render(
    <AppShell
      background="#000000"
      textColor="#ffffff"
      effectiveTheme={DEFAULT_THEMES[0]}
      backgroundMedia={{ renderBackgroundLayer: () => null, currentBackgroundLayer: layer, incomingBackgroundLayer: null }}
      {...props}
    >
      <p>content</p>
    </AppShell>,
  );

  it('tints a visible background photo and leaves plain themes alone', () => {
    const { unmount } = renderShell({ type: 'image', src: '/bg.jpg', visible: true });
    expect(screen.getByTestId('backdrop-scrim')).toBeInTheDocument();
    unmount();
    renderShell({ type: 'none', src: '', visible: false });
    expect(screen.queryByTestId('backdrop-scrim')).not.toBeInTheDocument();
  });
});
