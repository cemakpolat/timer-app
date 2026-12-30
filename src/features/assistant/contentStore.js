import { SCENES } from '../timer/scenes';

// Level-2 content the assistant creates as data (never code): scenes and
// ambience presets. Custom themes and routines reuse their existing stores.
export const CUSTOM_SCENES_KEY = 'customScenes';
export const AMBIENCE_PRESETS_KEY = 'ambiencePresets';

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
// Solid colours, hex/rgb/hsl and linear/radial gradients only; no url() or other CSS.
const SAFE_BACKGROUND = /^(?:#[0-9a-f]{3,8}|(?:rgb|rgba|hsl|hsla)\([\d\s.,%]+\)|(?:linear|radial)-gradient\((?:[\w\s.,%#()-])+\))$/i;

export const isHexColor = (value) => typeof value === 'string' && HEX.test(value.trim());
export const isSafeBackground = (value) => typeof value === 'string' && value.length <= 300 && SAFE_BACKGROUND.test(value.trim()) && !/url\s*\(/i.test(value);

const readList = (key) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeList = (key, list) => localStorage.setItem(key, JSON.stringify(list));

export const sceneKeyFromName = (name) => `custom_${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;

export function getCustomScenes() {
  return readList(CUSTOM_SCENES_KEY);
}

// Merges stored scenes into the shared SCENES catalogue (called once at startup).
export function loadCustomScenes() {
  for (const scene of getCustomScenes()) {
    if (scene?.key && !SCENES[scene.key]) {
      const { key, ...rest } = scene;
      SCENES[key] = rest;
    }
  }
}

export function saveCustomScene({ name, emoji, bg, card, accent, description }) {
  const cleanName = String(name || '').trim().slice(0, 40);
  if (!cleanName) throw new Error('Scene name is required.');
  if (!isSafeBackground(bg)) throw new Error('bg must be a colour or a linear/radial gradient.');
  if (card && !isSafeBackground(card)) throw new Error('card must be a colour such as rgba(0,0,0,0.3).');
  if (!isHexColor(accent)) throw new Error('accent must be a hex colour.');
  const key = sceneKeyFromName(cleanName);
  const scene = {
    key,
    name: cleanName,
    emoji: String(emoji || '✨').slice(0, 4),
    bg: bg.trim(),
    card: (card || 'rgba(0, 0, 0, 0.3)').trim(),
    accent: accent.trim(),
    description: String(description || `${cleanName} environment`).slice(0, 140),
    isCustom: true,
  };
  const list = getCustomScenes().filter((item) => item.key !== key);
  writeList(CUSTOM_SCENES_KEY, [...list, scene]);
  const { key: _key, ...rest } = scene;
  SCENES[key] = rest;
  return scene;
}

export function deleteCustomScene(name) {
  const list = getCustomScenes();
  const match = list.find((item) => item.name.toLowerCase() === String(name).toLowerCase() || item.key === name);
  if (!match) return false;
  writeList(CUSTOM_SCENES_KEY, list.filter((item) => item !== match));
  delete SCENES[match.key];
  return true;
}

export function getAmbiencePresets() {
  return readList(AMBIENCE_PRESETS_KEY);
}

export function findAmbiencePreset(name) {
  const wanted = String(name || '').toLowerCase();
  return getAmbiencePresets().find((preset) => preset.name.toLowerCase() === wanted) || null;
}

export function saveAmbiencePreset(preset) {
  const name = String(preset?.name || '').trim().slice(0, 40);
  if (!name) throw new Error('Preset name is required.');
  const entry = { ...preset, name, updatedAt: Date.now() };
  const list = getAmbiencePresets().filter((item) => item.name.toLowerCase() !== name.toLowerCase());
  writeList(AMBIENCE_PRESETS_KEY, [...list, entry]);
  return entry;
}

export function deleteAmbiencePreset(name) {
  const list = getAmbiencePresets();
  const next = list.filter((item) => item.name.toLowerCase() !== String(name).toLowerCase());
  if (next.length === list.length) return false;
  writeList(AMBIENCE_PRESETS_KEY, next);
  return true;
}
