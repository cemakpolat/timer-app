import { chatCompletion } from './providers';

export const MAX_AGENT_STEPS = 12;
const MAX_TOOL_RESULT_CHARS = 6000;

const stringifyResult = (value) => {
  let text;
  try {
    text = typeof value === 'string' ? value : JSON.stringify(value ?? { ok: true });
  } catch {
    text = String(value);
  }
  return text.length > MAX_TOOL_RESULT_CHARS ? `${text.slice(0, MAX_TOOL_RESULT_CHARS)}…(truncated)` : text;
};

// Runs one tool and always returns a JSON-safe result so the model can recover from mistakes.
export async function executeToolCall(tools, call) {
  const tool = tools.find((item) => item.name === call.name);
  if (!tool) return { ok: false, error: `Unknown tool "${call.name}".` };
  if (call.args?.__invalidJson !== undefined) return { ok: false, error: 'Arguments were not valid JSON.' };
  try {
    const result = await tool.run(call.args || {});
    return result === undefined ? { ok: true } : result;
  } catch (error) {
    return { ok: false, error: error?.message || String(error) };
  }
}

/**
 * Tool-calling loop: ask the model, run requested tools, feed results back,
 * repeat until the model answers without tools or the step limit is reached.
 * `onMessage` receives every new message (assistant turns and tool results).
 */
export async function runAgent({ connection, system, history, tools, onMessage = () => {}, onToolStart = () => {}, signal, maxSteps = MAX_AGENT_STEPS, settleMs = 60, fetchImpl }) {
  // Lets React commit state from one tool before the next tool (or the model) reads it.
  const settle = () => (settleMs > 0 ? new Promise((resolve) => setTimeout(resolve, settleMs)) : Promise.resolve());
  const messages = [...history];
  for (let step = 0; step < maxSteps; step += 1) {
    const reply = await chatCompletion({ ...connection, system, messages, tools, signal, fetchImpl });
    messages.push(reply);
    onMessage(reply);
    if (!reply.toolCalls.length) return messages;

    for (const call of reply.toolCalls) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      onToolStart(call);
      const result = await executeToolCall(tools, call);
      await settle();
      const toolMessage = {
        role: 'tool',
        toolCallId: call.id,
        name: call.name,
        content: stringifyResult(result),
        ok: result?.ok !== false,
      };
      messages.push(toolMessage);
      onMessage(toolMessage);
    }
  }
  const stop = { role: 'assistant', content: 'I stopped after several steps. Tell me if you want me to continue.', toolCalls: [] };
  messages.push(stop);
  onMessage(stop);
  return messages;
}
