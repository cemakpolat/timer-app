import React, { useState } from 'react';
import { Bot, ExternalLink, ImagePlus, KeyRound, Mic, ShieldAlert, Sparkles } from 'lucide-react';
import { SettingsBackButton } from '../../components/header/headerShared';
import { Button, Select } from '../../components/ui';
import useAssistantSettings, { VOICE_ENGINES, WHISPER_MODELS } from './assistantSettings';
import { PROVIDERS, PROVIDER_IDS, listModels } from './providers';
import { canUseBrowserSpeech, canUseLocalWhisper } from './speech';
import { IMAGE_MODELS } from './imageGeneration';
import '../../styles/ff-views.css';

const VOICE_ENGINE_LABELS = {
  auto: 'Automatic',
  whisper: 'On-device Whisper (private, free)',
  openai: 'OpenAI Whisper API',
  browser: 'Browser speech recognition',
};

const SwitchRow = ({ icon, title, description, checked, onChange, label }) => (
  <div className="ff-switch-row ff-view-switch-row">
    <span className="ff-option__icon" aria-hidden="true">{icon}</span>
    <span className="ff-option__text">
      <span className="ff-option__title">{title}</span>
      {description && <span className="ff-option__desc">{description}</span>}
    </span>
    <button
      type="button"
      role="switch"
      className="ff-view-switch"
      aria-checked={checked}
      aria-label={label || title}
      onClick={() => onChange(!checked)}
    />
  </div>
);

export default function AssistantSettingsView({ theme, setSettingsView }) {
  const { settings, apiKeys, apiKey, model, baseUrl, update, setApiKey } = useAssistantSettings();
  const [remoteModels, setRemoteModels] = useState({});
  const [check, setCheck] = useState(null);
  const [checking, setChecking] = useState(false);
  const provider = PROVIDERS[settings.provider];
  const modelOptions = Array.from(new Set([...(remoteModels[settings.provider] || provider.models), model].filter(Boolean)));
  const whisperReady = canUseLocalWhisper();

  const setModel = (value) => update({ models: { ...settings.models, [settings.provider]: value } });
  const setBaseUrl = (value) => update({ baseUrls: { ...settings.baseUrls, [settings.provider]: value } });

  const testConnection = async () => {
    setChecking(true);
    setCheck(null);
    try {
      const ids = await listModels({ providerId: settings.provider, apiKey, baseUrl, qwenRegion: settings.qwenRegion });
      if (ids.length) setRemoteModels((prev) => ({ ...prev, [settings.provider]: ids }));
      setCheck({ ok: true, text: `Connected. ${ids.length} models available.` });
    } catch (err) {
      setCheck({ ok: false, text: err?.message || String(err) });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="ff-view" style={{ minWidth: 280 }}>
      <div className="ff-settings__header">
        <SettingsBackButton theme={theme} onBack={() => setSettingsView('main')} />
        <div className="ff-settings__title ff-settings__title--inline">AI Assistant</div>
      </div>

      <SwitchRow
        icon={<Bot size={16} strokeWidth={1.75} />}
        title="Enable assistant"
        description="Shows a chat button that can control the app: timers, rooms, scenes, weather, music, themes and more."
        checked={settings.enabled}
        onChange={(enabled) => update({ enabled })}
      />

      <label className="ff-field">
        <span className="ff-field__label">Provider</span>
        <Select
          className="ff-input ff-select"
          value={settings.provider}
          onChange={(event) => {
            setCheck(null);
            update({ provider: event.target.value });
          }}
        >
          {PROVIDER_IDS.map((id) => <option key={id} value={id}>{PROVIDERS[id].label}</option>)}
        </Select>
      </label>

      <label className="ff-field">
        <span className="ff-field__label">API key</span>
        <input
          className="ff-input"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={`${provider.label} API key`}
          value={apiKey}
          onChange={(event) => setApiKey(settings.provider, event.target.value)}
        />
        <a className="ff-hint" href={provider.keyUrl} target="_blank" rel="noopener noreferrer">
          Get a key <ExternalLink size={11} aria-hidden="true" />
        </a>
      </label>

      <label className="ff-field">
        <span className="ff-field__label">Model</span>
        <Select className="ff-input ff-select" value={model} onChange={(event) => setModel(event.target.value)}>
          {modelOptions.map((id) => <option key={id} value={id}>{id}</option>)}
        </Select>
      </label>
      <label className="ff-field">
        <span className="ff-field__label">Custom model ID (optional)</span>
        <input
          className="ff-input"
          spellCheck={false}
          placeholder="e.g. a newer model name"
          value={modelOptions.includes(model) && provider.models.includes(model) ? '' : model}
          onChange={(event) => setModel(event.target.value.trim() || provider.models[0])}
        />
      </label>

      {settings.provider === 'qwen' && (
        <label className="ff-field">
          <span className="ff-field__label">Region</span>
          <Select className="ff-input ff-select" value={settings.qwenRegion} onChange={(event) => update({ qwenRegion: event.target.value })}>
            <option value="intl">International (Singapore)</option>
            <option value="cn">China (Beijing)</option>
          </Select>
        </label>
      )}

      <label className="ff-field">
        <span className="ff-field__label">Base URL / proxy (optional)</span>
        <input
          className="ff-input"
          type="url"
          spellCheck={false}
          placeholder={provider.regions ? provider.regions[settings.qwenRegion] : provider.baseUrl}
          value={settings.baseUrls?.[settings.provider] || ''}
          onChange={(event) => setBaseUrl(event.target.value)}
        />
        <span className="ff-hint">Use this if the provider blocks browser requests (CORS) or for a compatible gateway.</span>
      </label>

      <Button variant="secondary" size="sm" onClick={testConnection} disabled={!apiKey || checking} icon={<KeyRound size={14} />}>
        {checking ? 'Checking…' : 'Test connection & load models'}
      </Button>
      {check && (
        <div className={`ff-callout ${check.ok ? 'ff-callout--success' : 'ff-callout--danger'}`} role="status">{check.text}</div>
      )}

      <SwitchRow
        icon={<Sparkles size={16} strokeWidth={1.75} />}
        title="Allow creating content"
        description="Lets the assistant save new themes, scenes, routines and ambience presets."
        checked={settings.allowCreate}
        onChange={(allowCreate) => update({ allowCreate })}
      />

      {settings.allowCreate && (
        <SwitchRow
          icon={<ImagePlus size={16} strokeWidth={1.75} />}
          title="Image generation"
          description="Lets the assistant create images with OpenAI and save them to your Background Images gallery."
          checked={settings.imageGeneration}
          onChange={(imageGeneration) => update({ imageGeneration })}
        />
      )}

      {settings.allowCreate && settings.imageGeneration && (
        <>
          {settings.provider !== 'openai' && (
            <label className="ff-field">
              <span className="ff-field__label">OpenAI API key (for images)</span>
              <input
                className="ff-input"
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder="OpenAI API key"
                value={apiKeys?.openai || ''}
                onChange={(event) => setApiKey('openai', event.target.value)}
              />
              <span className="ff-hint">Images are made by OpenAI, whichever provider runs the chat.</span>
            </label>
          )}
          <label className="ff-field">
            <span className="ff-field__label">Image model</span>
            <Select className="ff-input ff-select" value={settings.imageModel} onChange={(event) => update({ imageModel: event.target.value })}>
              {Array.from(new Set([...IMAGE_MODELS, settings.imageModel])).map((id) => <option key={id} value={id}>{id}</option>)}
            </Select>
          </label>
          <label className="ff-field">
            <span className="ff-field__label">Custom image model ID (optional)</span>
            <input
              className="ff-input"
              spellCheck={false}
              placeholder="e.g. a newer image model"
              value={IMAGE_MODELS.includes(settings.imageModel) ? '' : settings.imageModel}
              onChange={(event) => update({ imageModel: event.target.value.trim() || IMAGE_MODELS[0] })}
            />
          </label>
        </>
      )}

      <SwitchRow
        icon={<Mic size={16} strokeWidth={1.75} />}
        title="Voice input"
        description="Speak to the assistant with the microphone button."
        checked={settings.voiceEnabled}
        onChange={(voiceEnabled) => update({ voiceEnabled })}
      />

      {settings.voiceEnabled && (
        <>
          <label className="ff-field">
            <span className="ff-field__label">Speech engine</span>
            <Select className="ff-input ff-select" value={settings.voiceEngine} onChange={(event) => update({ voiceEngine: event.target.value })}>
              {VOICE_ENGINES.map((id) => <option key={id} value={id}>{VOICE_ENGINE_LABELS[id]}</option>)}
            </Select>
            <span className="ff-hint">
              {whisperReady
                ? 'On-device Whisper runs locally (whisper.cpp, MIT). The model downloads once and is cached.'
                : `On-device Whisper is unavailable in this browser. ${canUseBrowserSpeech() ? 'Automatic uses OpenAI Whisper (with an OpenAI key) or browser speech.' : 'Automatic uses OpenAI Whisper if an OpenAI key is set.'}`}
            </span>
          </label>
          {(settings.voiceEngine === 'whisper' || (settings.voiceEngine === 'auto' && whisperReady)) && (
            <label className="ff-field">
              <span className="ff-field__label">Whisper model</span>
              <Select className="ff-input ff-select" value={settings.whisperModel} onChange={(event) => update({ whisperModel: event.target.value })}>
                {Object.entries(WHISPER_MODELS).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}
              </Select>
            </label>
          )}
          <label className="ff-field">
            <span className="ff-field__label">Spoken language</span>
            <input
              className="ff-input"
              spellCheck={false}
              placeholder="auto"
              value={settings.voiceLanguage === 'auto' ? '' : settings.voiceLanguage}
              onChange={(event) => update({ voiceLanguage: event.target.value.trim() || 'auto' })}
            />
            <span className="ff-hint">Leave empty to detect automatically, or enter a code like en, de, tr.</span>
          </label>
        </>
      )}

      <div className="ff-callout ff-callout--warning">
        <ShieldAlert size={16} aria-hidden="true" />
        <span>
          API keys are stored only in this browser and sent directly to the provider you choose. They are never synced or included in backups.
          Usage is billed to your provider account.
        </span>
      </div>
    </div>
  );
}
