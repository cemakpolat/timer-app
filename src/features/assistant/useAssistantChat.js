import { useCallback, useRef, useState } from 'react';
import { runAgent } from './agent';
import { getRegisteredTools } from './toolRegistry';
import useAssistantSettings from './assistantSettings';

const MAX_USER_TURNS_KEPT = 12;

export function buildSystemPrompt({ state, allowCreate, now = new Date() }) {
  return [
    'You are the built-in assistant of Focus & Fit, a web app with focus rooms (shared group timers with chat), timers (countdown, interval, stopwatch, multi-step routines), immersive scenes, animated weather effects, background images/videos, ambient music, themes and a design system.',
    'You operate the app only through the provided tools. When the user asks for something, call the tools that do it, then reply in one or two short sentences describing what changed. Never claim something happened unless a tool returned ok.',
    'Use list_options (or list_music / list_rooms) to find exact names before setting things when you are not sure. If a tool returns an error, fix the arguments and try again, or explain the problem briefly.',
    'You can control almost everything: timers, stopwatch and the sequence builder; timer cards in the Timer tab (create, edit, recolour, group, start, delete, share); themes and individual colours (background, card, accent, text); design, weather, ambient sound, music, backgrounds and slideshows; focus rooms (create, join, chat, settings, share, calendar export); progress (streaks, achievements, daily challenge, time capsules); world clocks; break reminders, alarm sound and other preferences; uploaded media; data export.',
    'For moods like "make it rainy and cozy", combine several tools: weather effect, ambient sound, theme or scene, background.',
    allowCreate
      ? 'You may create content as data: themes, scenes, routines and ambience presets, and images with generate_image when that tool is available. Pick readable colour contrast. Never write or suggest code changes to the app.'
      : 'Creating new themes, scenes, routines or presets is disabled by the user; only use existing options.',
    'Do not send room chat messages, leave rooms or delete items unless the user clearly asked. Answer questions about the app directly without tools when possible.',
    'Reply in the language the user writes in.',
    `Current time: ${now.toString()}.`,
    state ? `Current app state: ${JSON.stringify(state)}` : '',
  ].filter(Boolean).join('\n');
}

// Keep the last N user turns; cutting at user messages keeps tool calls paired with their results.
export function trimHistory(messages, maxUserTurns = MAX_USER_TURNS_KEPT) {
  let seen = 0;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === 'user') {
      seen += 1;
      if (seen === maxUserTurns) return messages.slice(index);
    }
  }
  return messages;
}

const toolLabel = (name) => name.replace(/_/g, ' ');

export default function useAssistantChat() {
  const { settings, apiKey, model, baseUrl } = useAssistantSettings();
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [activity, setActivity] = useState(null);
  const [error, setError] = useState(null);
  const historyRef = useRef([]);
  const abortRef = useRef(null);

  const send = useCallback(async (text) => {
    const content = String(text || '').trim();
    if (!content || abortRef.current) return;
    setError(null);

    const userMessage = { role: 'user', content };
    const history = trimHistory([...historyRef.current, userMessage]);
    historyRef.current = history;
    setMessages((prev) => [...prev, { id: `${Date.now()}-u`, role: 'user', text: content }]);

    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);

    try {
      const tools = getRegisteredTools();
      let state = null;
      try {
        state = await tools.find((tool) => tool.name === 'get_app_state')?.run({});
      } catch {
        state = null;
      }
      const finalMessages = await runAgent({
        connection: { providerId: settings.provider, apiKey, model, baseUrl, qwenRegion: settings.qwenRegion },
        system: buildSystemPrompt({ state, allowCreate: settings.allowCreate }),
        history,
        tools,
        signal: controller.signal,
        onToolStart: (call) => setActivity(toolLabel(call.name)),
        onMessage: (message) => {
          if (message.role === 'assistant') {
            setActivity(null);
            setMessages((prev) => [
              ...prev,
              ...(message.content ? [{ id: `${Date.now()}-${prev.length}-a`, role: 'assistant', text: message.content }] : []),
            ]);
          } else if (message.role === 'tool') {
            setMessages((prev) => [...prev, { id: `${Date.now()}-${prev.length}-t`, role: 'tool', text: toolLabel(message.name), ok: message.ok }]);
          }
        },
      });
      historyRef.current = finalMessages;
    } catch (err) {
      if (err?.name !== 'AbortError') setError(err?.message || String(err));
      // Drop the unanswered user turn so the next request starts from a valid history.
      historyRef.current = historyRef.current.slice(0, -1);
    } finally {
      abortRef.current = null;
      setBusy(false);
      setActivity(null);
    }
  }, [settings.provider, settings.qwenRegion, settings.allowCreate, apiKey, model, baseUrl]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const clear = useCallback(() => {
    abortRef.current?.abort();
    historyRef.current = [];
    setMessages([]);
    setError(null);
  }, []);

  return { messages, busy, activity, error, send, stop, clear };
}
