// LLM provider catalogue and request adapters. All providers are called directly
// from the browser with the user's own key. OpenAI, DeepSeek and Qwen share the
// OpenAI Chat Completions format; Anthropic uses the Messages API.

export const PROVIDERS = {
  openai: {
    id: 'openai',
    label: 'OpenAI',
    format: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    keyUrl: 'https://platform.openai.com/api-keys',
    models: ['gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna'],
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic',
    format: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    keyUrl: 'https://platform.claude.com/settings/keys',
    models: ['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-haiku-5-5', 'claude-fable-5-2'],
  },
  deepseek: {
    id: 'deepseek',
    label: 'DeepSeek',
    format: 'openai',
    baseUrl: 'https://api.deepseek.com',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    models: ['deepseek-flash', 'deepseek-v4-pro'],
  },
  qwen: {
    id: 'qwen',
    label: 'Qwen (Alibaba Model Studio)',
    format: 'openai',
    baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    keyUrl: 'https://modelstudio.console.alibabacloud.com/',
    models: ['qwen4-max', 'qwen3.7-plus', 'qwen-plus'],
    regions: {
      intl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
      cn: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    },
  },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS);

const MAX_OUTPUT_TOKENS = 4096;

const trimSlash = (url) => String(url || '').replace(/\/+$/, '');

export function resolveBaseUrl(providerId, { baseUrl, qwenRegion } = {}) {
  if (baseUrl && baseUrl.trim()) return trimSlash(baseUrl.trim());
  const provider = PROVIDERS[providerId];
  if (!provider) throw new Error(`Unknown provider "${providerId}"`);
  if (provider.regions && provider.regions[qwenRegion]) return provider.regions[qwenRegion];
  return provider.baseUrl;
}

const safeParseArgs = (raw) => {
  if (raw && typeof raw === 'object') return raw;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return { __invalidJson: String(raw) };
  }
};

// ---- OpenAI-compatible (OpenAI, DeepSeek, Qwen) ----

export function toOpenAIMessages(system, messages, providerId) {
  const out = system ? [{ role: 'system', content: system }] : [];
  for (const message of messages) {
    if (message.role === 'user') {
      out.push({ role: 'user', content: message.content });
    } else if (message.role === 'assistant') {
      // Replay the provider's own message so extras (e.g. DeepSeek reasoning_content) survive tool turns.
      if (message.raw && message.rawProvider === providerId) {
        out.push(message.raw);
        continue;
      }
      const entry = { role: 'assistant', content: message.content || null };
      if (message.toolCalls?.length) {
        entry.tool_calls = message.toolCalls.map((call) => ({
          id: call.id,
          type: 'function',
          function: { name: call.name, arguments: JSON.stringify(call.args || {}) },
        }));
      }
      out.push(entry);
    } else if (message.role === 'tool') {
      out.push({ role: 'tool', tool_call_id: message.toolCallId, content: message.content });
    }
  }
  return out;
}

export function toOpenAITools(tools) {
  return tools.map((tool) => ({
    type: 'function',
    function: { name: tool.name, description: tool.description, parameters: tool.parameters },
  }));
}

export function parseOpenAIResponse(data, providerId) {
  const message = data?.choices?.[0]?.message;
  if (!message) throw new Error('The model returned an empty response.');
  return {
    role: 'assistant',
    content: typeof message.content === 'string' ? message.content : '',
    toolCalls: (message.tool_calls || []).map((call) => ({
      id: call.id,
      name: call.function?.name,
      args: safeParseArgs(call.function?.arguments),
    })),
    raw: message,
    rawProvider: providerId,
  };
}

// ---- Anthropic Messages API ----

export function toAnthropicMessages(messages) {
  const out = [];
  const push = (role, blocks) => {
    const last = out[out.length - 1];
    if (last && last.role === role) last.content.push(...blocks);
    else out.push({ role, content: [...blocks] });
  };
  for (const message of messages) {
    if (message.role === 'user') {
      push('user', [{ type: 'text', text: message.content }]);
    } else if (message.role === 'assistant') {
      // Thinking blocks must be passed back unchanged during tool use.
      if (Array.isArray(message.raw) && message.raw.length && message.rawProvider === 'anthropic') {
        push('assistant', message.raw);
        continue;
      }
      const blocks = [];
      if (message.content) blocks.push({ type: 'text', text: message.content });
      for (const call of message.toolCalls || []) {
        blocks.push({ type: 'tool_use', id: call.id, name: call.name, input: call.args || {} });
      }
      if (blocks.length) push('assistant', blocks);
    } else if (message.role === 'tool') {
      push('user', [{ type: 'tool_result', tool_use_id: message.toolCallId, content: message.content }]);
    }
  }
  return out;
}

export function toAnthropicTools(tools) {
  return tools.map((tool) => ({ name: tool.name, description: tool.description, input_schema: tool.parameters }));
}

export function parseAnthropicResponse(data) {
  const blocks = Array.isArray(data?.content) ? data.content : null;
  if (!blocks) throw new Error('The model returned an empty response.');
  return {
    role: 'assistant',
    content: blocks.filter((block) => block.type === 'text').map((block) => block.text).join('\n').trim(),
    toolCalls: blocks
      .filter((block) => block.type === 'tool_use')
      .map((block) => ({ id: block.id, name: block.name, args: safeParseArgs(block.input) })),
    raw: blocks,
    rawProvider: 'anthropic',
  };
}

// ---- HTTP ----

function buildHeaders(provider, apiKey) {
  if (provider.format === 'anthropic') {
    return {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    };
  }
  return { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` };
}

async function readError(response) {
  let detail = '';
  try {
    const body = await response.json();
    detail = body?.error?.message || body?.message || JSON.stringify(body).slice(0, 300);
  } catch {
    detail = '';
  }
  const hint = response.status === 401 || response.status === 403 ? ' Check the API key.' : '';
  return new Error(`${response.status} ${response.statusText || 'request failed'}${detail ? `: ${detail}` : ''}.${hint}`);
}

export async function request(url, init, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(url, init);
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new Error(`Could not reach ${new URL(url).host}. The provider may block browser requests (CORS); set a proxy base URL in AI Assistant settings.`);
  }
  if (!response.ok) throw await readError(response);
  return response.json();
}

/**
 * One model turn. Returns a normalized assistant message:
 * { role: 'assistant', content, toolCalls: [{ id, name, args }], raw, rawProvider }
 */
export async function chatCompletion({ providerId, apiKey, model, baseUrl, qwenRegion, system, messages, tools = [], signal, fetchImpl = fetch }) {
  const provider = PROVIDERS[providerId];
  if (!provider) throw new Error(`Unknown provider "${providerId}"`);
  if (!apiKey) throw new Error(`Add your ${provider.label} API key in Settings → AI Assistant.`);
  if (!model) throw new Error('Choose a model in Settings → AI Assistant.');
  const root = resolveBaseUrl(providerId, { baseUrl, qwenRegion });
  const headers = buildHeaders(provider, apiKey);

  if (provider.format === 'anthropic') {
    const body = { model, max_tokens: MAX_OUTPUT_TOKENS, system, messages: toAnthropicMessages(messages) };
    if (tools.length) body.tools = toAnthropicTools(tools);
    const data = await request(`${root}/messages`, { method: 'POST', headers, body: JSON.stringify(body), signal }, fetchImpl);
    return parseAnthropicResponse(data);
  }

  const body = { model, messages: toOpenAIMessages(system, messages, providerId) };
  if (tools.length) body.tools = toOpenAITools(tools);
  const modelKey = `${root}|${model}`;
  if (tools.length && NO_REASONING_WITH_TOOLS.has(modelKey)) body.reasoning_effort = 'none';
  const send = () => request(`${root}/chat/completions`, { method: 'POST', headers, body: JSON.stringify(body), signal }, fetchImpl);
  let data;
  try {
    data = await send();
  } catch (error) {
    // Some reasoning models only accept function tools in Chat Completions with reasoning turned
    // off. Older models reject the parameter, so it is only sent after the provider asks for it.
    if (!tools.length || body.reasoning_effort || !/reasoning_effort/.test(error?.message || '')) throw error;
    NO_REASONING_WITH_TOOLS.add(modelKey);
    body.reasoning_effort = 'none';
    data = await send();
  }
  return parseOpenAIResponse(data, providerId);
}

const NO_REASONING_WITH_TOOLS = new Set();

// Lists model ids available to the key; doubles as a connection test.
export async function listModels({ providerId, apiKey, baseUrl, qwenRegion, signal, fetchImpl = fetch }) {
  const provider = PROVIDERS[providerId];
  if (!provider) throw new Error(`Unknown provider "${providerId}"`);
  if (!apiKey) throw new Error(`Add your ${provider.label} API key first.`);
  const root = resolveBaseUrl(providerId, { baseUrl, qwenRegion });
  const url = provider.format === 'anthropic' ? `${root}/models?limit=100` : `${root}/models`;
  const headers = buildHeaders(provider, apiKey);
  delete headers['content-type'];
  const data = await request(url, { headers, signal }, fetchImpl);
  return (data?.data || []).map((model) => model.id).filter(Boolean).sort();
}
