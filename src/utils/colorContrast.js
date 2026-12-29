// WCAG AA minimum contrast for normal-size text
export const MIN_TEXT_CONTRAST = 4.5;

// getTextOpacity() values below this are borders, dividers and tinted fills
// (0.05-0.2 across the app); from here up they are text and icon colours.
const TEXT_OPACITY_THRESHOLD = 0.3;
const RAISED_SURFACE_TINT = 0.14;

// Parses #rgb, #rrggbb, rgb() and rgba() into { r, g, b, a } (0-255, alpha 0-1); null otherwise
export const parseColor = (color) => {
  if (typeof color !== 'string') return null;
  const value = color.trim().toLowerCase();
  if (value === 'white') return { r: 255, g: 255, b: 255, a: 1 };
  if (value === 'black') return { r: 0, g: 0, b: 0, a: 1 };

  const hexMatch = value.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hexMatch) {
    const hex = hexMatch[1].length === 3
      ? hexMatch[1].split('').map((c) => c + c).join('')
      : hexMatch[1];
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: 1,
    };
  }

  const rgbMatch = value.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3]),
      a: rgbMatch[4] === undefined ? 1 : Math.min(1, Math.max(0, Number(rgbMatch[4]))),
    };
  }

  return null;
};

const toHex = ({ r, g, b }) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

// Composites `foreground` (any parseColor format, alpha honoured) over an opaque `background`; returns #rrggbb
export const blendColors = (foreground, background, alpha) => {
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  if (!fg || !bg) return null;
  const a = (alpha === undefined ? 1 : alpha) * fg.a;
  return toHex({
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
  });
};

// Every colour stop of a CSS gradient, or the colour itself
export const extractColors = (value) => {
  if (typeof value !== 'string') return [];
  if (parseColor(value)) return [value.trim()];
  return value.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]*\)/gi) || [];
};

// Utility function to calculate relative luminance of a color
export const getLuminance = (color) => {
  const parsed = parseColor(color) || { r: 0, g: 0, b: 0 };
  const [rs, gs, bs] = [parsed.r, parsed.g, parsed.b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });

  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
};

export const isLightColor = (color) => getLuminance(color) > 0.5;

export const getContrastRatio = (colorA, colorB) => {
  const [light, dark] = [getLuminance(colorA), getLuminance(colorB)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};

// White text unless it falls below WCAG AA (4.5:1) and black reads better
// (e.g. on mid-tone accents like #3b82f6, where white only reaches 3.7:1).
export const getContrastColor = (bgColor) => {
  const parsed = parseColor(bgColor);
  if (!parsed) return '#ffffff';
  const solid = toHex(parsed);
  const whiteRatio = getContrastRatio(solid, '#ffffff');
  if (whiteRatio >= MIN_TEXT_CONTRAST) return '#ffffff';
  return getContrastRatio(solid, '#000000') > whiteRatio ? '#000000' : '#ffffff';
};

// Opaque colours text can sit on in a theme: the page background (each gradient stop)
// and the card colour composited over it.
export const getThemeSurfaces = (theme) => {
  const pageColors = extractColors(theme?.bg)
    .map((color) => blendColors(color, '#000000'))
    .filter(Boolean);
  const pages = pageColors.length > 0 ? pageColors : ['#000000'];
  const cards = parseColor(theme?.card)
    ? pages.map((page) => blendColors(theme.card, page))
    : [];
  return [...new Set([...pages, ...cards])];
};

const getBaseTextColor = (theme) => {
  if (parseColor(theme?.text)) return theme.text;
  const [surface] = getThemeSurfaces(theme);
  return isLightColor(surface) ? '#000000' : '#ffffff';
};

// Lowest opacity of `textColor` that keeps MIN_TEXT_CONTRAST on every surface (1 if none does)
export const getMinReadableOpacity = (textColor, surfaces) => {
  const meetsContrast = (alpha) => surfaces.every((surface) => (
    getContrastRatio(blendColors(textColor, surface, alpha), surface) >= MIN_TEXT_CONTRAST
  ));
  if (!meetsContrast(1)) return 1;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i += 1) {
    const mid = (low + high) / 2;
    if (meetsContrast(mid)) high = mid; else low = mid;
  }
  return Math.ceil(high * 100) / 100;
};

const minOpacityCache = new Map();

const getThemeMinTextOpacity = (theme, baseColor) => {
  const key = `${baseColor}|${theme?.bg}|${theme?.card}`;
  if (!minOpacityCache.has(key)) {
    const surfaces = getThemeSurfaces(theme);
    // Secondary text also sits on raised tints (chips, list rows, hover states) a little lighter than the card
    const raised = surfaces.map((surface) => blendColors(baseColor, surface, RAISED_SURFACE_TINT));
    minOpacityCache.set(key, getMinReadableOpacity(baseColor, [...surfaces, ...raised]));
  }
  return minOpacityCache.get(key);
};

// Theme text colour at the given opacity. Text-level opacities are raised just enough
// to stay readable (WCAG AA) on the theme's background and cards, so secondary text
// keeps its dimmed look without dropping below 4.5:1 on any theme.
export const getTextOpacity = (theme, opacity = 0.7) => {
  const baseColor = getBaseTextColor(theme);
  const { r, g, b } = parseColor(baseColor);
  const alpha = opacity >= TEXT_OPACITY_THRESHOLD
    ? Math.max(opacity, getThemeMinTextOpacity(theme, baseColor))
    : opacity;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

// Text colour that stays readable on the theme: the theme's own text colour, or black/white
// when a (custom) theme's text colour is too close to its background.
export const getReadableTextColor = (theme) => {
  const surfaces = getThemeSurfaces(theme);
  const text = theme?.text;
  if (parseColor(text) && surfaces.every((surface) => getContrastRatio(text, surface) >= MIN_TEXT_CONTRAST)) {
    return text;
  }
  const candidates = ['#ffffff', '#000000'];
  const worstRatio = (color) => Math.min(...surfaces.map((surface) => getContrastRatio(color, surface)));
  return candidates.sort((a, b) => worstRatio(b) - worstRatio(a))[0];
};

// Opacity of a scrim in `scrimColor` laid over `backgrounds` (colours or gradients)
// so `textColor` reaches MIN_TEXT_CONTRAST
export const getScrimOpacity = (textColor, backgrounds, scrimColor) => {
  const colors = backgrounds.flatMap(extractColors).map((color) => blendColors(color, '#000000'));
  const meetsContrast = (alpha) => colors.every((bg) => (
    getContrastRatio(textColor, blendColors(scrimColor, bg, alpha)) >= MIN_TEXT_CONTRAST
  ));
  if (meetsContrast(0)) return 0;
  for (let alpha = 0.05; alpha < 1; alpha += 0.05) {
    if (meetsContrast(alpha)) return Math.round(alpha * 100) / 100;
  }
  return 1;
};

// Photos and videos can be any colour, so text over them always gets this much scrim
// (strongest behind the centred content column).
const MEDIA_SCRIM_CENTER = 0.55;
const MEDIA_SCRIM_EDGE = 0.3;

// Tint laid between the page backdrop (scene gradient, photo or video) and the content
// so text drawn straight onto the page stays readable. Null when no tint is needed.
export function getBackdropScrim({ textColor, sceneBackground, hasMedia }) {
  if (!parseColor(textColor)) return null;
  // Dark scrim under light text, light scrim under dark text
  const scrimColor = getContrastColor(textColor);
  const { r, g, b } = parseColor(scrimColor);
  const rgba = (alpha) => `rgba(${r}, ${g}, ${b}, ${alpha})`;

  if (hasMedia) {
    return `radial-gradient(ellipse at center, ${rgba(MEDIA_SCRIM_CENTER)} 0%, ${rgba(MEDIA_SCRIM_EDGE)} 100%)`;
  }
  if (sceneBackground) {
    const alpha = getScrimOpacity(textColor, [sceneBackground], scrimColor);
    return alpha > 0 ? rgba(alpha) : null;
  }
  return null;
}

// Centralized styles for inputs for consistency and easier modification
export const inputStyle = (accentColor, textColor = '#ffffff', borderColor = 'rgba(255,255,255,0.1)', borderRadius = 0) => ({
  width: '100%',
  background: 'rgba(255,255,255,0.05)',
  border: `1px solid ${borderColor}`,
  borderRadius: borderRadius,
  padding: 12,
  color: textColor,
  fontSize: 14,
  boxSizing: 'border-box',
});
