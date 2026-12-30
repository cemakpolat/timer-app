import {
  DEFAULT_DESIGN,
  DEFAULT_LABELS,
  DESIGN_JSON_SCHEMA,
} from './designSchema';
import {
  getContrastColor,
  getContrastRatio,
  getReadableTextColor,
  getTextOpacity,
  getThemeSurfaces,
  MIN_TEXT_CONTRAST,
  parseColor,
} from '../utils/colorContrast';

const INVALID = Symbol('invalid');

const typeOf = (value) => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isFinite(value) ? 'number' : 'invalid-number';
  return typeof value;
};

const isPlainObject = (value) => typeOf(value) === 'object';

// Minimal JSON Schema subset (type, enum, pattern, min/max, length, items, uniqueItems, properties,
// additionalProperties:false). Invalid parts are dropped and reported; numbers are clamped.
const sanitize = (value, schema, path, errors) => {
  const types = [].concat(schema.type);
  const type = typeOf(value);
  if (!types.includes(type)) {
    errors.push(`${path}: expected ${types.join(' or ')}`);
    return INVALID;
  }
  if (type === 'null') return null;
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${path}: must be one of ${schema.enum.join(', ')}`);
    return INVALID;
  }

  if (type === 'string') {
    // eslint-disable-next-line no-control-regex
    const text = value.replace(/[\u0000-\u001f\u007f]/g, '').trim();
    if (schema.minLength !== undefined && text.length < schema.minLength) {
      errors.push(`${path}: too short`);
      return INVALID;
    }
    if (schema.maxLength !== undefined && text.length > schema.maxLength) {
      errors.push(`${path}: longer than ${schema.maxLength} characters`);
      return INVALID;
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(text)) {
      errors.push(`${path}: invalid format`);
      return INVALID;
    }
    return text;
  }

  if (type === 'number') {
    const min = schema.minimum ?? -Infinity;
    const max = schema.maximum ?? Infinity;
    return Math.min(max, Math.max(min, value));
  }

  if (type === 'array') {
    let items = value
      .map((item, index) => sanitize(item, schema.items, `${path}[${index}]`, errors))
      .filter((item) => item !== INVALID);
    if (schema.uniqueItems) items = [...new Set(items)];
    if (schema.minItems !== undefined && items.length < schema.minItems) {
      errors.push(`${path}: needs at least ${schema.minItems} item(s)`);
      return INVALID;
    }
    return items;
  }

  if (type === 'object') {
    const result = {};
    Object.entries(value).forEach(([key, child]) => {
      const childSchema = schema.properties?.[key];
      if (!childSchema) {
        errors.push(`${path}.${key}: unknown property`);
        return;
      }
      const clean = sanitize(child, childSchema, `${path}.${key}`, errors);
      if (clean !== INVALID) result[key] = clean;
    });
    return result;
  }

  return value;
};

// Maps where null means "remove the override" rather than "set to null".
const NULLABLE_MAPS = new Set(['colors', 'content.labels']);

const mergeInto = (base, patch, path = '') => {
  const result = { ...base };
  Object.entries(patch).forEach(([key, value]) => {
    const childPath = path ? `${path}.${key}` : key;
    if (value === null && NULLABLE_MAPS.has(path)) {
      delete result[key];
    } else if (isPlainObject(value) && isPlainObject(base?.[key])) {
      result[key] = mergeInto(base[key], value, childPath);
    } else {
      result[key] = Array.isArray(value) ? [...value] : value;
    }
  });
  return result;
};

const normalizeDesign = (design) => {
  const merged = mergeInto(DEFAULT_DESIGN, design);
  const hidden = new Set(merged.layout.hiddenActions);
  merged.layout = {
    ...merged.layout,
    headerActions: merged.layout.headerActions.filter((id) => !hidden.has(id)),
  };
  return merged;
};

export const sanitizeDesignPatch = (patch) => {
  const errors = [];
  if (!isPlainObject(patch)) {
    return { patch: {}, errors: ['design patch must be a JSON object'] };
  }
  const clean = sanitize(patch, DESIGN_JSON_SCHEMA, 'design', errors);
  return { patch: clean === INVALID ? {} : clean, errors };
};

// Applies a (possibly untrusted) patch; valid parts are applied even when others are rejected.
export const applyDesignPatch = (current, patch) => {
  const { patch: clean, errors } = sanitizeDesignPatch(patch);
  const design = normalizeDesign(mergeInto(current, clean));
  return { design, errors, ok: errors.length === 0 };
};

export const loadDesign = (stored) => {
  if (!stored) return normalizeDesign({});
  try {
    return applyDesignPatch(DEFAULT_DESIGN, JSON.parse(stored)).design;
  } catch {
    return normalizeDesign({});
  }
};

// Saved designs always carry navPosition, so the old 'top' default is moved to 'bottom' once.
export const migrateStoredDesign = (stored) => {
  if (!stored) return stored;
  try {
    const parsed = JSON.parse(stored);
    if (parsed?.layout?.navPosition !== 'top') return stored;
    return JSON.stringify({ ...parsed, layout: { ...parsed.layout, navPosition: 'bottom' } });
  } catch {
    return stored;
  }
};

export const getLabel = (design, key) => design?.content?.labels?.[key] || DEFAULT_LABELS[key] || key;

// Header actions split into inline buttons and the overflow menu, honouring order and hidden ids.
export const getHeaderActionLayout = (design, allIds) => {
  const hidden = new Set(design.layout.hiddenActions);
  const inline = design.layout.headerActions.filter((id) => allIds.includes(id) && !hidden.has(id));
  const overflow = allIds.filter((id) => !inline.includes(id) && !hidden.has(id));
  return { inline, overflow };
};

const FONT_STACKS = {
  system: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  rounded: "ui-rounded, 'SF Pro Rounded', 'Nunito', 'Varela Round', system-ui, sans-serif",
  serif: "ui-serif, 'New York', 'Iowan Old Style', Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace",
  humanist: "'Avenir Next', Avenir, 'Segoe UI', 'Trebuchet MS', 'Gill Sans', system-ui, sans-serif",
};
const DENSITY_FACTORS = { compact: 0.8, comfortable: 1, spacious: 1.2 };
const SHADOW_VALUES = {
  none: 'none',
  soft: '0 1px 0 rgba(255,255,255,0.05) inset, 0 10px 30px rgba(0,0,0,0.22)',
  strong: '0 1px 0 rgba(255,255,255,0.06) inset, 0 20px 48px rgba(0,0,0,0.4)',
};

const toHex = (color, fallback) => {
  const parsed = parseColor(color);
  if (!parsed) return fallback;
  return `#${[parsed.r, parsed.g, parsed.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
};

export const withAlpha = (color, alpha) => {
  const parsed = parseColor(color) || { r: 0, g: 0, b: 0 };
  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${alpha})`;
};

// Resolves the design against the active theme into concrete, contrast-checked values.
export const resolveDesign = (design, theme = {}) => {
  const { colors, shape, effects } = design;
  const bg = colors.bg ?? theme.bg ?? '#000000';
  const surface = toHex(colors.surface ?? theme.card, '#1a1a1a');
  const accent = toHex(colors.accent ?? theme.accent, '#3b82f6');
  const text = getReadableTextColor({ bg, card: surface, text: colors.text ?? theme.text });
  const surfaces = getThemeSurfaces({ bg, card: surface });
  const surfaceSolid = surfaces[surfaces.length - 1];
  const accentInk = getContrastRatio(accent, surfaceSolid) >= MIN_TEXT_CONTRAST ? accent : text;
  const radius = shape.radius ?? (Number.isFinite(Number(theme.borderRadius)) ? Number(theme.borderRadius) : 12);
  const danger = colors.danger ?? '#ef4444';

  return {
    bg,
    surface,
    surfaceSolid,
    accent,
    accentInk,
    accentContrast: getContrastColor(accent),
    text,
    textMuted: getTextOpacity({ bg, card: surface, text }, 0.72),
    textSubtle: getTextOpacity({ bg, card: surface, text }, 0.55),
    success: colors.success ?? '#10b981',
    warning: colors.warning ?? '#f59e0b',
    danger,
    dangerContrast: getContrastColor(danger),
    radius,
    glass: Boolean(effects.glass),
  };
};

const shiftHue = (hex, degrees) => {
  const c = parseColor(hex);
  if (!c) return hex;
  const r = c.r / 255; const g = c.g / 255; const b = c.b / 255;
  const max = Math.max(r, g, b); const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  h = (h * 60 + degrees + 360) % 360;
  const k = (1 - Math.abs(2 * l - 1)) * sat;
  const x = k * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - k / 2;
  const [r1, g1, b1] = h < 60 ? [k, x, 0] : h < 120 ? [x, k, 0] : h < 180 ? [0, k, x] : h < 240 ? [0, x, k] : h < 300 ? [x, 0, k] : [k, 0, x];
  const toByte = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toByte(r1)}${toByte(g1)}${toByte(b1)}`;
};

const buildAmbience = (ambience, accent) => {
  if (ambience === 'glow') {
    return `radial-gradient(60% 45% at 12% 0%, ${withAlpha(accent, 0.22)}, transparent 70%), radial-gradient(55% 45% at 100% 100%, ${withAlpha(accent, 0.14)}, transparent 70%)`;
  }
  if (ambience === 'aurora') {
    const warm = shiftHue(accent, 50);
    const cool = shiftHue(accent, -45);
    return [
      `radial-gradient(42% 38% at 18% 12%, ${withAlpha(accent, 0.30)}, transparent 70%)`,
      `radial-gradient(38% 34% at 88% 22%, ${withAlpha(warm, 0.20)}, transparent 70%)`,
      `radial-gradient(46% 40% at 70% 92%, ${withAlpha(cool, 0.22)}, transparent 70%)`,
    ].join(', ');
  }
  return 'none';
};

export const buildCssVars = (design, resolved) => {
  const { shape, effects, typography } = design;
  const { radius } = resolved;
  const controlRadius = { pill: '999px', square: '0px', rounded: `${Math.round(radius * 0.75)}px` }[shape.controlShape];
  return {
    '--ff-bg': resolved.bg,
    '--ff-surface': effects.glass ? withAlpha(resolved.surface, effects.surfaceOpacity) : resolved.surface,
    '--ff-surface-solid': resolved.surfaceSolid,
    '--ff-surface-2': withAlpha(resolved.text, 0.06),
    '--ff-surface-3': withAlpha(resolved.text, 0.11),
    '--ff-border': withAlpha(resolved.text, 0.12),
    '--ff-border-strong': withAlpha(resolved.text, 0.22),
    '--ff-text': resolved.text,
    '--ff-text-muted': resolved.textMuted,
    '--ff-text-subtle': resolved.textSubtle,
    '--ff-accent': resolved.accent,
    '--ff-accent-ink': resolved.accentInk,
    '--ff-accent-contrast': resolved.accentContrast,
    '--ff-accent-soft': withAlpha(resolved.accent, 0.16),
    '--ff-accent-ring': withAlpha(resolved.accent, 0.5),
    '--ff-accent-glow': withAlpha(resolved.accent, 0.35),
    '--ff-success': resolved.success,
    '--ff-warning': resolved.warning,
    '--ff-danger': resolved.danger,
    '--ff-danger-contrast': resolved.dangerContrast,
    '--ff-radius': `${radius}px`,
    '--ff-radius-sm': `${Math.round(radius * 0.66)}px`,
    '--ff-control-radius': controlRadius,
    '--ff-density': String(DENSITY_FACTORS[design.density]),
    '--ff-scale': String(typography.scale),
    '--ff-blur': effects.glass ? `${effects.blur}px` : '0px',
    '--ff-shadow': SHADOW_VALUES[effects.shadow],
    '--ff-font': FONT_STACKS[typography.font],
    '--ff-font-title': FONT_STACKS[typography.titleFont],
    '--ff-font-timer': FONT_STACKS[typography.timerFont],
    '--ff-glow': buildAmbience(effects.ambience, resolved.accent),
  };
};

export const buildDataAttributes = (design) => ({
  'data-ff-button': design.shape.buttonStyle,
  'data-ff-shape': design.shape.controlShape,
  'data-ff-glass': design.effects.glass ? 'on' : 'off',
  'data-ff-surface': design.effects.surfaceStyle,
  'data-ff-ambience': design.effects.ambience,
  'data-ff-nav': design.layout.navPosition,
});

// Theme object for components that still use inline `theme.*` styles, with design overrides merged in.
export const designToTheme = (theme, resolved) => ({
  ...theme,
  bg: resolved.bg,
  card: resolved.surface,
  accent: resolved.accent,
  text: resolved.text,
  borderRadius: resolved.radius,
});
