import React, { useEffect, useRef, useState } from 'react';
import { Bot, Check, Loader2, Mic, Send, Square, Trash2, X, AlertTriangle } from 'lucide-react';
import { IconButton } from '../../components/ui';
import useAssistantSettings from './assistantSettings';
import useAssistantChat from './useAssistantChat';
import useVoiceInput from './useVoiceInput';
import '../../styles/ff-assistant.css';

const SUGGESTIONS = [
  'Make it rainy and cozy',
  'Start a 25 minute focus timer',
  'Create a calm forest theme',
  'Open a study room for 50 minutes',
];

// Renders the little markdown models use in short replies (**bold**, `code`) as React nodes.
const formatReply = (text) => String(text || '').split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((part, index) => {
  if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
  if (/^`[^`]+`$/.test(part)) return <code key={index}>{part.slice(1, -1)}</code>;
  return part;
});

const VOICE_STATUS = {
  loading: 'Loading speech model…',
  recording: 'Listening… tap the mic to stop',
  transcribing: 'Transcribing…',
};

function AssistantSheet({ onClose, liftForMusic }) {
  const { settings, apiKeys, baseUrl } = useAssistantSettings();
  const { messages, busy, activity, error, send, stop, clear } = useAssistantChat();
  const [draft, setDraft] = useState('');
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const configured = Boolean(apiKeys[settings.provider]);

  const voice = useVoiceInput({
    settings,
    openaiKey: apiKeys.openai,
    openaiBaseUrl: settings.provider === 'openai' ? baseUrl : settings.baseUrls?.openai,
    onText: (text) => {
      setDraft((current) => (current ? `${current} ${text}` : text));
      inputRef.current?.focus();
    },
  });

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, activity, error]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = (text = draft) => {
    if (!text.trim() || busy) return;
    send(text);
    setDraft('');
  };

  const voiceBusy = voice.status === 'loading' || voice.status === 'transcribing';
  const voiceText = voice.status === 'error'
    ? voice.error
    : voice.status === 'loading' && voice.progress != null
      ? `Downloading speech model… ${voice.progress}%`
      : VOICE_STATUS[voice.status];

  return (
    <section
      className={`ff-assistant-sheet${liftForMusic ? ' ff-assistant-sheet--lifted' : ''}`}
      role="dialog"
      aria-label="AI assistant"
    >
      <header className="ff-assistant-sheet__header">
        <span className="ff-assistant-sheet__title"><Bot size={18} aria-hidden="true" /> Assistant</span>
        <div className="ff-assistant-sheet__actions">
          <IconButton label="Clear conversation" onClick={clear} disabled={!messages.length && !error}>
            <Trash2 size={16} />
          </IconButton>
          <IconButton label="Close assistant" onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>
      </header>

      <div className="ff-assistant-sheet__messages" ref={listRef} aria-live="polite">
        {!configured && (
          <p className="ff-assistant-note">
            Add an API key for {settings.provider} in Settings → AI Assistant to start chatting.
          </p>
        )}
        {configured && !messages.length && (
          <div className="ff-assistant-suggestions">
            {SUGGESTIONS.map((suggestion) => (
              <button key={suggestion} type="button" className="ff-chip" onClick={() => submit(suggestion)}>
                {suggestion}
              </button>
            ))}
          </div>
        )}
        {messages.map((message) => (message.role === 'tool' ? (
          <div key={message.id} className={`ff-assistant-tool${message.ok === false ? ' ff-assistant-tool--error' : ''}`}>
            {message.ok === false ? <AlertTriangle size={12} aria-hidden="true" /> : <Check size={12} aria-hidden="true" />}
            {message.text}
          </div>
        ) : (
          <div key={message.id} className={`ff-assistant-msg ff-assistant-msg--${message.role}`}>
            {message.role === 'assistant' ? formatReply(message.text) : message.text}
          </div>
        )))}
        {busy && (
          <div className="ff-assistant-tool ff-assistant-tool--pending">
            <Loader2 size={12} className="ff-assistant-spin" aria-hidden="true" />
            {activity || 'Thinking…'}
          </div>
        )}
        {error && <div className="ff-assistant-error" role="alert">{error}</div>}
      </div>

      {voiceText && (
        <div className={`ff-assistant-voice${voice.status === 'error' ? ' ff-assistant-voice--error' : ''}`}>{voiceText}</div>
      )}

      <form
        className="ff-assistant-sheet__composer"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <textarea
          ref={inputRef}
          className="ff-input ff-assistant-input"
          rows={1}
          value={draft}
          placeholder={configured ? 'Ask me to change something…' : 'Configure a provider first'}
          aria-label="Message the assistant"
          disabled={!configured}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
        />
        {settings.voiceEnabled && (
          <IconButton
            label={voice.status === 'recording' ? 'Stop recording' : 'Speak'}
            pressed={voice.status === 'recording'}
            className={voice.status === 'recording' ? 'ff-assistant-mic--live' : undefined}
            onClick={voice.toggle}
            disabled={!configured || voiceBusy}
          >
            {voiceBusy ? <Loader2 size={16} className="ff-assistant-spin" /> : <Mic size={16} />}
          </IconButton>
        )}
        {busy ? (
          <IconButton label="Stop" onClick={stop}><Square size={16} /></IconButton>
        ) : (
          <IconButton label="Send" type="submit" disabled={!configured || !draft.trim()}><Send size={16} /></IconButton>
        )}
      </form>
    </section>
  );
}

export default function AssistantLauncher({ liftForMusic = false }) {
  const { settings } = useAssistantSettings();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);

  if (!settings.enabled) return null;

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <>
      {open && <AssistantSheet onClose={close} liftForMusic={liftForMusic} />}
      {!open && (
        <button
          ref={buttonRef}
          type="button"
          className={`ff-assistant-fab${liftForMusic ? ' ff-assistant-fab--lifted' : ''}`}
          aria-label="Open AI assistant"
          title="AI assistant"
          onClick={() => setOpen(true)}
        >
          <Bot size={22} />
        </button>
      )}
    </>
  );
}
