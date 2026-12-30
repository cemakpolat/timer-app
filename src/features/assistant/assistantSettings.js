import { useSyncExternalStore } from 'react';
import { PROVIDERS, PROVIDER_IDS } from './providers';

export const ASSISTANT_SETTINGS_KEY = 'assistantSettings';
// Kept apart from the settings so backups can leave secrets out.
export const ASSISTANT_KEYS_KEY = 'assistantApiKeys';
export const PRIVATE_STORAGE_KEYS = [ASSISTANT_KEYS_KEY];

export const VOICE_ENGINES = ['auto', 'whisper', 'openai', 'browser'];
export const WHISPER_MODELS = {
  'tiny.en-q5_1': { label: 'Tiny · English (31 MB)', file: 'ggml-tiny.en-q5_1.bin' },
  'tiny-q5_1': { label: 'Tiny · Multilingual (31 MB)', file: 'ggml-tiny-q5_1.bin' },
  'base.en-q5_1': { label: 'Base · English (57 MB)', file: 'ggml-base.en-q5_1.bin' },
  'base-q5_1': { label: 'Base · Multilingual (57 MB)', file: 'ggml-base-q5_1.bin' },
};

export const DEFAULT_ASSISTANT_SETTINGS = {
  enabled: false,
  provider: 'openai',
  models: Object.fromEntries(PROVIDER_IDS.map((id) => [id, PROVIDERS[id].models[0]])),
  baseUrls: {},
  qwenRegion: 'intl',
  allowCreate: true,
  voiceEnabled: true,
  voiceEngine: 'auto',
  whisperModel: 'tiny.en-q5_1',
  voiceLanguage: 'auto',
  imageGeneration: true,
  imageModel: 'gpt-image-2',
};

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const normalize = (stored) => {
  const value = stored && typeof stored === 'object' ? stored : {};
  return {
    ...DEFAULT_ASSISTANT_SETTINGS,
    ...value,
    provider: PROVIDERS[value.provider] ? value.provider : DEFAULT_ASSISTANT_SETTINGS.provider,
    models: { ...DEFAULT_ASSISTANT_SETTINGS.models, ...(value.models || {}) },
    baseUrls: { ...(value.baseUrls || {}) },
    voiceEngine: VOICE_ENGINES.includes(value.voiceEngine) ? value.voiceEngine : 'auto',
    whisperModel: WHISPER_MODELS[value.whisperModel] ? value.whisperModel : DEFAULT_ASSISTANT_SETTINGS.whisperModel,
    imageModel: String(value.imageModel || '').trim() || DEFAULT_ASSISTANT_SETTINGS.imageModel,
  };
};

let state = null;
const listeners = new Set();

const load = () => ({
  settings: normalize(read(ASSISTANT_SETTINGS_KEY, null)),
  apiKeys: { ...(read(ASSISTANT_KEYS_KEY, {}) || {}) },
});

export const getAssistantState = () => {
  if (!state) state = load();
  return state;
};

const emit = () => listeners.forEach((listener) => listener());

export function updateAssistantSettings(patch) {
  const current = getAssistantState();
  const next = normalize({ ...current.settings, ...(typeof patch === 'function' ? patch(current.settings) : patch) });
  state = { ...current, settings: next };
  try {
    localStorage.setItem(ASSISTANT_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // storage full or blocked; keep the in-memory value
  }
  emit();
}

export function setAssistantApiKey(providerId, key) {
  const current = getAssistantState();
  const apiKeys = { ...current.apiKeys };
  const trimmed = String(key || '').trim();
  if (trimmed) apiKeys[providerId] = trimmed;
  else delete apiKeys[providerId];
  state = { ...current, apiKeys };
  try {
    localStorage.setItem(ASSISTANT_KEYS_KEY, JSON.stringify(apiKeys));
  } catch {
    // ignore
  }
  emit();
}

// Re-read storage (e.g. after "clear cache" or a backup import).
export function reloadAssistantState() {
  state = load();
  emit();
}

const subscribe = (listener) => {
  listeners.add(listener);
  const onStorage = (event) => {
    if (event.key === null || event.key === ASSISTANT_SETTINGS_KEY || event.key === ASSISTANT_KEYS_KEY) reloadAssistantState();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
};

export default function useAssistantSettings() {
  const { settings, apiKeys } = useSyncExternalStore(subscribe, getAssistantState, getAssistantState);
  return {
    settings,
    apiKeys,
    apiKey: apiKeys[settings.provider] || '',
    model: settings.models[settings.provider] || '',
    baseUrl: settings.baseUrls[settings.provider] || '',
    update: updateAssistantSettings,
    setApiKey: setAssistantApiKey,
  };
}
