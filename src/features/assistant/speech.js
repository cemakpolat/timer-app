import { WHISPER_MODELS } from './assistantSettings';
import { resolveBaseUrl } from './providers';

const MODEL_BASE_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/';
const MODEL_CACHE = 'ff-whisper-models';

export const canUseLocalWhisper = () => typeof window !== 'undefined'
  && window.crossOriginIsolated === true
  && typeof WebAssembly === 'object'
  && typeof AudioContext !== 'undefined';

export const canUseBrowserSpeech = () => typeof window !== 'undefined'
  && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

export const canRecordAudio = () => typeof navigator !== 'undefined'
  && Boolean(navigator.mediaDevices?.getUserMedia)
  && typeof window.MediaRecorder !== 'undefined';

/**
 * Pick the engine for a voice request.
 * auto: on-device Whisper → OpenAI Whisper (if an OpenAI key exists) → browser speech.
 */
export function resolveVoiceEngine(preferred, { hasOpenAIKey }) {
  const available = {
    whisper: canUseLocalWhisper() && canRecordAudio(),
    openai: hasOpenAIKey && canRecordAudio(),
    browser: canUseBrowserSpeech(),
  };
  if (preferred !== 'auto') return available[preferred] ? preferred : null;
  return ['whisper', 'openai', 'browser'].find((engine) => available[engine]) || null;
}

async function fetchModelFile(modelId, onProgress) {
  const model = WHISPER_MODELS[modelId];
  if (!model) throw new Error(`Unknown Whisper model "${modelId}"`);
  const url = `${MODEL_BASE_URL}${model.file}`;
  const cache = typeof caches !== 'undefined' ? await caches.open(MODEL_CACHE).catch(() => null) : null;

  let response = cache ? await cache.match(url) : null;
  if (!response) {
    const download = await fetch(url);
    if (!download.ok) throw new Error(`Model download failed (${download.status}).`);
    const total = Number(download.headers.get('content-length')) || 0;
    const reader = download.body?.getReader();
    let blob;
    if (reader) {
      const chunks = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        if (total) onProgress?.(Math.round((received / total) * 100));
      }
      blob = new Blob(chunks);
    } else {
      blob = await download.blob();
    }
    if (cache) await cache.put(url, new Response(blob)).catch(() => {});
    return new File([blob], model.file);
  }
  return new File([await response.blob()], model.file);
}

// Whisper marks non-speech as e.g. [BLANK_AUDIO] or (music).
export const cleanTranscript = (text) => String(text || '')
  .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

let transcriberPromise = null;
let transcriberModelId = null;

async function getTranscriber(modelId, onProgress) {
  if (transcriberPromise && transcriberModelId === modelId) return transcriberPromise;
  transcriberModelId = modelId;
  transcriberPromise = (async () => {
    const [{ default: createModule }, { FileTranscriber }] = await Promise.all([
      import('@transcribe/shout'),
      import('@transcribe/transcriber'),
    ]);
    const modelFile = await fetchModelFile(modelId, onProgress);
    const transcriber = new FileTranscriber({ createModule, model: modelFile });
    await transcriber.init();
    return transcriber;
  })();
  transcriberPromise.catch(() => {
    transcriberPromise = null;
    transcriberModelId = null;
  });
  return transcriberPromise;
}

export async function transcribeLocally(blob, { modelId, language = 'auto', onProgress }) {
  const transcriber = await getTranscriber(modelId, onProgress);
  const file = new File([blob], 'speech.webm', { type: blob.type || 'audio/webm' });
  // English-only models reject other language codes.
  const lang = modelId.includes('.en') ? 'en' : (language || 'auto');
  const result = await transcriber.transcribe(file, { lang });
  return cleanTranscript((result?.transcription || []).map((segment) => segment.text).join(' '));
}

export async function transcribeWithOpenAI(blob, { apiKey, baseUrl, language = 'auto', signal }) {
  const root = resolveBaseUrl('openai', { baseUrl });
  const form = new FormData();
  const extension = (blob.type || '').includes('mp4') ? 'mp4' : 'webm';
  form.append('file', blob, `speech.${extension}`);
  form.append('model', 'whisper-1');
  if (language && language !== 'auto') form.append('language', language);
  const response = await fetch(`${root}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
    signal,
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Transcription failed (${response.status}). ${body.slice(0, 200)}`);
  }
  const data = await response.json();
  return String(data.text || '').trim();
}
