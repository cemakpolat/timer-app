import { useCallback, useEffect, useRef, useState } from 'react';
import {
  canRecordAudio,
  resolveVoiceEngine,
  transcribeLocally,
  transcribeWithOpenAI,
} from './speech';

/**
 * Push-to-talk voice input. Call `start()` and later `stop()`. The transcript is passed to `onText`.
 * status is one of: idle | loading | recording | transcribing | error.
 */
export default function useVoiceInput({ settings, openaiKey, openaiBaseUrl, onText }) {
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [engine, setEngine] = useState(null);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const recognitionRef = useRef(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const language = settings.voiceLanguage || 'auto';

  const releaseStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  useEffect(() => () => {
    recognitionRef.current?.abort?.();
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    releaseStream();
  }, []);

  const fail = (err) => {
    setError(err?.message || String(err));
    setStatus('error');
    setProgress(null);
  };

  const startBrowserSpeech = () => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new Recognition();
    recognition.interimResults = false;
    recognition.continuous = false;
    if (language !== 'auto') recognition.lang = language;
    recognition.onresult = (event) => {
      const text = Array.from(event.results).map((result) => result[0]?.transcript || '').join(' ').trim();
      if (text) onTextRef.current?.(text);
    };
    recognition.onerror = (event) => {
      if (event.error !== 'aborted' && event.error !== 'no-speech') fail(new Error(`Speech recognition: ${event.error}`));
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setStatus((current) => (current === 'error' ? current : 'idle'));
    };
    recognitionRef.current = recognition;
    recognition.start();
    setStatus('recording');
  };

  const transcribe = async (blob, selectedEngine) => {
    setStatus(selectedEngine === 'whisper' ? 'loading' : 'transcribing');
    try {
      const text = selectedEngine === 'whisper'
        ? await transcribeLocally(blob, {
          modelId: settings.whisperModel,
          language,
          onProgress: (value) => setProgress(value),
        })
        : await transcribeWithOpenAI(blob, { apiKey: openaiKey, baseUrl: openaiBaseUrl, language });
      setProgress(null);
      setStatus('idle');
      if (text) onTextRef.current?.(text);
    } catch (err) {
      fail(err);
    }
  };

  const start = useCallback(async () => {
    if (status === 'recording' || status === 'loading' || status === 'transcribing') return;
    setError(null);
    const selectedEngine = resolveVoiceEngine(settings.voiceEngine || 'auto', { hasOpenAIKey: Boolean(openaiKey) });
    setEngine(selectedEngine);
    if (!selectedEngine) {
      fail(new Error('Voice input is not available in this browser with the current settings.'));
      return;
    }
    if (selectedEngine === 'browser') {
      try {
        startBrowserSpeech();
      } catch (err) {
        fail(err);
      }
      return;
    }
    if (!canRecordAudio()) {
      fail(new Error('Microphone recording is not supported here.'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunks.push(event.data);
      };
      recorder.onstop = () => {
        releaseStream();
        recorderRef.current = null;
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size) transcribe(blob, selectedEngine);
        else setStatus('idle');
      };
      recorderRef.current = recorder;
      recorder.start();
      setStatus('recording');
    } catch (err) {
      releaseStream();
      fail(err?.name === 'NotAllowedError' ? new Error('Microphone permission was denied.') : err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, settings.voiceEngine, settings.whisperModel, language, openaiKey, openaiBaseUrl]);

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  }, []);

  const toggle = useCallback(() => {
    if (status === 'recording') stop();
    else start();
  }, [status, start, stop]);

  return { status, progress, error, engine, start, stop, toggle };
}
