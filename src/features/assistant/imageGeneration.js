import { request, resolveBaseUrl } from './providers';
import { getAssistantState } from './assistantSettings';

export const IMAGE_MODELS = ['gpt-image-2', 'gpt-image-1'];
export const IMAGE_SIZES = { landscape: '1536x1024', square: '1024x1024', portrait: '1024x1536' };

const base64ToBlob = (data, type = 'image/png') => {
  const bytes = atob(data);
  const buffer = new Uint8Array(bytes.length);
  for (let index = 0; index < bytes.length; index += 1) buffer[index] = bytes.charCodeAt(index);
  return new Blob([buffer], { type });
};

/** Image generation uses the OpenAI key, whichever provider runs the chat. */
export function getImageGenerationConfig(state = getAssistantState()) {
  const { settings, apiKeys } = state;
  const apiKey = apiKeys.openai || '';
  return {
    available: Boolean(settings.imageGeneration && apiKey),
    apiKey,
    model: settings.imageModel,
    baseUrl: settings.baseUrls?.openai || '',
  };
}

/** Generates one image through the OpenAI Images API and returns it as a Blob. */
export async function generateImage({ apiKey, model, baseUrl, prompt, size = IMAGE_SIZES.landscape, signal, fetchImpl = fetch }) {
  if (!apiKey) throw new Error('Image generation needs an OpenAI API key in AI Assistant settings.');
  const data = await request(`${resolveBaseUrl('openai', { baseUrl })}/images/generations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, prompt, size, n: 1 }),
    signal,
  }, fetchImpl);
  const image = data?.data?.[0];
  if (image?.b64_json) return base64ToBlob(image.b64_json);
  if (image?.url) {
    const response = await fetchImpl(image.url, { signal });
    if (!response.ok) throw new Error(`Could not download the generated image (${response.status}).`);
    return response.blob();
  }
  throw new Error('The image service returned no image.');
}
