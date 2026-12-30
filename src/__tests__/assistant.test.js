import { toAnthropicMessages, parseAnthropicResponse, toOpenAIMessages, parseOpenAIResponse, chatCompletion } from '../features/assistant/providers';
import { runAgent, executeToolCall } from '../features/assistant/agent';
import { isSafeBackground, saveCustomScene, saveAmbiencePreset, findAmbiencePreset } from '../features/assistant/contentStore';
import { buildAppTools } from '../features/assistant/appTools';
import { buildMusicTools } from '../features/assistant/musicTools';
import { buildFeatureTools } from '../features/assistant/featureTools';
import { generateImage } from '../features/assistant/imageGeneration';
import { updateAssistantSettings, setAssistantApiKey } from '../features/assistant/assistantSettings';
import { trimHistory } from '../features/assistant/useAssistantChat';
import { cleanTranscript } from '../features/assistant/speech';
import { SCENES } from '../features/timer/scenes';

const jsonResponse = (body, status = 200) => ({
  ok: status < 400,
  status,
  statusText: status < 400 ? 'OK' : 'Error',
  json: async () => body,
});

const toolTurn = [
  { role: 'user', content: 'make it rainy' },
  { role: 'assistant', content: '', toolCalls: [{ id: 'c1', name: 'set_weather_effect', args: { effect: 'rain' } }, { id: 'c2', name: 'navigate', args: { tab: 'timer' } }] },
  { role: 'tool', toolCallId: 'c1', name: 'set_weather_effect', content: '{"ok":true}' },
  { role: 'tool', toolCallId: 'c2', name: 'navigate', content: '{"ok":true}' },
];

describe('assistant providers', () => {
  it('groups parallel Anthropic tool results into one user message', () => {
    const out = toAnthropicMessages(toolTurn);
    expect(out.map((message) => message.role)).toEqual(['user', 'assistant', 'user']);
    expect(out[2].content.map((block) => block.tool_use_id)).toEqual(['c1', 'c2']);
    expect(out[1].content[0]).toEqual({ type: 'tool_use', id: 'c1', name: 'set_weather_effect', input: { effect: 'rain' } });
  });

  it('replays raw provider messages so thinking/reasoning blocks survive tool turns', () => {
    const anthropic = parseAnthropicResponse({ content: [{ type: 'thinking', thinking: 'x', signature: 's' }, { type: 'tool_use', id: 't1', name: 'a', input: {} }] });
    expect(toAnthropicMessages([{ role: 'user', content: 'hi' }, anthropic])[1].content[0].type).toBe('thinking');

    const deepseek = parseOpenAIResponse({ choices: [{ message: { role: 'assistant', content: null, reasoning_content: 'r', tool_calls: [{ id: 'x', type: 'function', function: { name: 'a', arguments: '{"n":1}' } }] } }] }, 'deepseek');
    expect(deepseek.toolCalls).toEqual([{ id: 'x', name: 'a', args: { n: 1 } }]);
    expect(toOpenAIMessages('sys', [deepseek], 'deepseek')[1].reasoning_content).toBe('r');
    // A different provider gets a rebuilt message without foreign fields.
    expect(toOpenAIMessages('sys', [deepseek], 'openai')[1].reasoning_content).toBeUndefined();
  });

  it('marks unparseable tool arguments instead of throwing', () => {
    const reply = parseOpenAIResponse({ choices: [{ message: { content: '', tool_calls: [{ id: 'x', function: { name: 'a', arguments: '{bad' } }] } }] }, 'openai');
    expect(reply.toolCalls[0].args.__invalidJson).toBe('{bad');
  });

  it('sends Qwen requests to the selected region and adds a key hint on 401', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ error: { message: 'bad key' } }, 401));
    await expect(chatCompletion({ providerId: 'qwen', qwenRegion: 'cn', apiKey: 'k', model: 'qwen-plus', messages: [], fetchImpl }))
      .rejects.toThrow(/bad key.*Check the API key/);
    expect(fetchImpl.mock.calls[0][0]).toBe('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions');
  });
});

describe('runAgent', () => {
  it('runs requested tools, feeds results back and stops on a plain answer', async () => {
    const run = vi.fn(() => ({ ok: true }));
    const replies = [
      { choices: [{ message: { content: '', tool_calls: [{ id: 'c1', function: { name: 'set_x', arguments: '{"v":2}' } }] } }] },
      { choices: [{ message: { content: 'Done.' } }] },
    ];
    const fetchImpl = vi.fn(async () => jsonResponse(replies.shift()));
    const messages = await runAgent({
      connection: { providerId: 'openai', apiKey: 'k', model: 'm' },
      system: 's',
      history: [{ role: 'user', content: 'go' }],
      tools: [{ name: 'set_x', description: '', parameters: { type: 'object', properties: {} }, run }],
      settleMs: 0,
      fetchImpl,
    });
    expect(run).toHaveBeenCalledWith({ v: 2 });
    expect(messages.map((message) => message.role)).toEqual(['user', 'assistant', 'tool', 'assistant']);
    const secondBody = JSON.parse(fetchImpl.mock.calls[1][1].body);
    expect(secondBody.messages.at(-1)).toEqual({ role: 'tool', tool_call_id: 'c1', content: '{"ok":true}' });
  });

  it('turns unknown tools and thrown errors into error results', async () => {
    expect(await executeToolCall([], { name: 'nope', args: {} })).toEqual({ ok: false, error: 'Unknown tool "nope".' });
    const boom = { name: 'boom', run: () => { throw new Error('bad input'); } };
    expect(await executeToolCall([boom], { name: 'boom', args: {} })).toEqual({ ok: false, error: 'bad input' });
  });
});

describe('assistant content and tools', () => {
  beforeEach(() => localStorage.clear());

  it('rejects unsafe scene backgrounds and registers valid scenes', () => {
    expect(isSafeBackground('url(https://evil.example/x.png)')).toBe(false);
    expect(isSafeBackground('linear-gradient(135deg, #000 0%, #fff 100%)')).toBe(true);
    expect(() => saveCustomScene({ name: 'Bad', bg: 'url(x)', accent: '#fff' })).toThrow();
    const scene = saveCustomScene({ name: 'Night Lake', bg: '#0a1020', accent: '#4fd1c5' });
    expect(SCENES[scene.key]).toMatchObject({ name: 'Night Lake', bg: '#0a1020' });
    delete SCENES[scene.key];
  });

  it('stores ambience presets by name', () => {
    saveAmbiencePreset({ name: 'Rainy Cafe', weatherEffect: 'rain', ambientSound: 'Relaxing Rain' });
    expect(findAmbiencePreset('rainy cafe')).toMatchObject({ weatherEffect: 'rain' });
  });

  const makeCtx = (allowCreate = true) => ({
    settings: { setWeatherEffect: vi.fn(), setWeatherConfig: vi.fn(), weatherConfig: {}, themes: [], addCustomTheme: vi.fn(), setTheme: vi.fn() },
    navigation: { setActiveMainTab: vi.fn(), setActiveFeatureTab: vi.fn() },
    assistant: { allowCreate },
  });
  const tool = (ctx, name) => buildAppTools(() => ctx).find((item) => item.name === name);

  it('hides creation tools when creating content is disabled', () => {
    const names = (allow) => buildAppTools(() => makeCtx(allow)).map((item) => item.name);
    expect(names(true)).toContain('create_theme');
    expect(names(false)).not.toContain('create_theme');
    expect(names(false)).toContain('set_weather_effect');
  });

  it('validates weather effects and theme colours before touching app state', () => {
    const ctx = makeCtx();
    expect(() => tool(ctx, 'set_weather_effect').run({ effect: 'lava' })).toThrow(/Unknown weather effect/);
    expect(tool(ctx, 'set_weather_effect').run({ effect: 'rain', opacity: 5 })).toEqual({ ok: true, effect: 'rain' });
    expect(ctx.settings.setWeatherEffect).toHaveBeenCalledWith('rain');
    expect(ctx.settings.setWeatherConfig.mock.calls[0][0].rain.opacity).toBe(1);

    expect(() => tool(ctx, 'create_theme').run({ name: 'X', bg: 'red', card: '#111', accent: '#222', text: '#fff' })).toThrow();
    expect(ctx.settings.addCustomTheme).not.toHaveBeenCalled();
  });

  it('plays music by fuzzy name through the header player', async () => {
    const player = { selectAndPlayAmbientValue: vi.fn(async () => true) };
    const tools = buildMusicTools(() => ({ player, musicSelections: [{ selectionId: 'abc', name: 'Morning Jazz' }], customMusicFiles: [] }));
    const play = tools.find((item) => item.name === 'play_music');
    expect(await play.run({ track: 'morning jazz' })).toEqual({ ok: true, playing: 'Morning Jazz' });
    expect(player.selectAndPlayAmbientValue).toHaveBeenCalledWith('library_abc');
    await expect(play.run({ track: 'polka' })).rejects.toThrow(/No track/);
  });

  describe('feature tools', () => {
    const makeFeatureCtx = (saved = []) => {
      const ctx = {
        persistence: { saved },
        design: { applyDesign: vi.fn(() => ({ ok: true })) },
        settings: { themes: [{ name: 'Midnight', isDefault: true }, { name: 'Mine', bg: '#000000', card: '#111111', accent: '#222222', text: '#ffffff', isDefault: false }], addCustomTheme: vi.fn((theme) => theme), deleteTheme: vi.fn(), setTheme: vi.fn() },
        navigation: { setActiveMainTab: vi.fn(), setActiveFeatureTab: vi.fn() },
        timer: { startSavedTimer: vi.fn() },
        assistant: { allowCreate: true },
      };
      ctx.persistence.setSaved = vi.fn((update) => { ctx.persistence.saved = update(ctx.persistence.saved); });
      return ctx;
    };
    const featureTool = (ctx, name) => buildFeatureTools(() => ctx).find((item) => item.name === name);

    it('creates, edits, starts and deletes timer cards', () => {
      const ctx = makeFeatureCtx([{ name: 'Deep Work', duration: 50, unit: 'min', min: 50, color: '#3b82f6', group: 'Work' }]);
      expect(featureTool(ctx, 'create_timer_card').run({ name: 'Tea', minutes: 3, seconds: 30, color: '#22c55e' }).card).toMatchObject({ name: 'Tea', seconds: 210, group: 'Custom' });
      expect(ctx.persistence.saved[0]).toMatchObject({ duration: 210, unit: 'sec' });
      expect(() => featureTool(ctx, 'create_timer_card').run({ name: 'Bad', minutes: 1, color: 'green' })).toThrow();

      featureTool(ctx, 'update_timer_card').run({ card: 'deep work', color: '#ef4444', minutes: 25 });
      expect(ctx.persistence.saved[1]).toMatchObject({ color: '#ef4444', duration: 25, unit: 'min', group: 'Work' });

      featureTool(ctx, 'start_timer_card').run({ card: 0 });
      expect(ctx.timer.startSavedTimer).toHaveBeenCalledWith(ctx.persistence.saved[0]);

      featureTool(ctx, 'timer_card_group').run({ group: 'work', action: 'rename', new_name: 'Focus' });
      expect(ctx.persistence.saved[1].group).toBe('Focus');
      featureTool(ctx, 'delete_timer_card').run({ card: 'Tea' });
      expect(ctx.persistence.saved.map((card) => card.name)).toEqual(['Deep Work']);
    });

    it('maps card colour to the design surface and resets overrides', () => {
      const ctx = makeFeatureCtx();
      featureTool(ctx, 'set_colors').run({ card: '#101820', accent: '#ff8800' });
      expect(ctx.design.applyDesign).toHaveBeenCalledWith({ colors: { surface: '#101820', accent: '#ff8800' } });
      featureTool(ctx, 'set_colors').run({ reset: true });
      expect(ctx.design.applyDesign.mock.calls[1][0].colors.surface).toBeNull();
    });

    it('edits custom themes but not built-in ones', () => {
      const ctx = makeFeatureCtx();
      expect(() => featureTool(ctx, 'update_theme').run({ name: 'Midnight', accent: '#ff0000' })).toThrow(/built in/);
      featureTool(ctx, 'update_theme').run({ name: 'mine', accent: '#ff0000' });
      expect(ctx.settings.addCustomTheme).toHaveBeenCalledWith(expect.objectContaining({ name: 'Mine', accent: '#ff0000', bg: '#000000' }));
      expect(ctx.settings.setTheme).toHaveBeenCalled();
    });

    it('generates an image into the gallery and sets it as background', async () => {
      const ctx = makeFeatureCtx();
      expect(featureTool(ctx, 'generate_image')).toBeUndefined();

      updateAssistantSettings({ imageGeneration: true, imageModel: 'gpt-image-2' });
      setAssistantApiKey('openai', 'sk-test');
      const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => ({ data: [{ b64_json: btoa('png-bytes') }] }) }));
      vi.stubGlobal('fetch', fetchImpl);
      ctx.media = { background: {
        images: { uploadBackgroundImage: vi.fn(async (file) => ({ id: 'custom_1', name: file.name.replace(/\.png$/, '') })), setSelectedBackgroundId: vi.fn() },
        videos: { setSelectedVideoId: vi.fn() },
        slides: { slideSets: [], setActiveSlideSetId: vi.fn(), addImageToSet: vi.fn() },
      } };
      try {
        const result = await featureTool(ctx, 'generate_image').run({ prompt: 'misty forest lake', name: 'Misty Lake' });
        expect(result).toMatchObject({ ok: true, id: 'custom_1', name: 'Misty Lake' });
        const body = JSON.parse(fetchImpl.mock.calls[0][1].body);
        expect(body).toMatchObject({ model: 'gpt-image-2', prompt: 'misty forest lake', size: '1536x1024' });
        expect(ctx.media.background.images.setSelectedBackgroundId).toHaveBeenCalledWith('custom_1');
      } finally {
        vi.unstubAllGlobals();
        setAssistantApiKey('openai', '');
      }
    });

    it('adds and removes slideshow items and reorders the music playlist', async () => {
      const ctx = makeFeatureCtx();
      const slides = { slideSets: [{ id: 's1', name: 'Calm', mediaItems: [{ id: 'm1', type: 'image', assetId: 'img1' }] }], addImageToSet: vi.fn(), addVideoToSet: vi.fn(), removeMediaItemFromSet: vi.fn() };
      ctx.media = {
        background: { images: { getAllBackgroundImages: () => [{ id: 'img1', name: 'Forest' }, { id: 'img2', name: 'Ocean' }] }, videos: { getAllBackgroundVideos: () => [] }, slides },
        musicLibrary: { musicSelections: [{ selectionId: 'a', name: 'Rain' }, { selectionId: 'b', name: 'Piano' }], reorderMusicSelection: vi.fn() },
      };
      const show = featureTool(ctx, 'slideshow');
      expect(await show.run({ action: 'add_items', name: 'calm', images: ['ocean'] })).toEqual({ ok: true, added: 1 });
      expect(slides.addImageToSet).toHaveBeenCalledWith('s1', 'img2');
      expect(await show.run({ action: 'remove_items', name: 'Calm', images: ['Forest'] })).toEqual({ ok: true, removed: 1 });
      expect(slides.removeMediaItemFromSet).toHaveBeenCalledWith('s1', 'm1');
      await expect(show.run({ action: 'add_items', name: 'Calm', images: ['Nope'] })).rejects.toThrow(/Unknown media/);

      expect(featureTool(ctx, 'music_library').run({ action: 'move', track: 'piano', position: 1 })).toEqual({ ok: true, position: 1 });
      expect(ctx.media.musicLibrary.reorderMusicSelection).toHaveBeenCalledWith(1, 0);
    });

    it('builds composites and room sequences from new steps and timer card blocks', async () => {
      const ctx = makeFeatureCtx([
        { name: 'Sprint', duration: 45, unit: 'sec', color: '#ef4444', group: 'HIIT' },
        { name: 'Recover', duration: 15, unit: 'sec', color: '#3b82f6', group: 'HIIT' },
      ]);
      const result = featureTool(ctx, 'create_composite').run({
        name: 'HIIT Blast', rounds: 2, category: 'cardio',
        items: [{ name: 'Jog', duration_seconds: 120 }, { block: 'sprint' }, { block: 'Recover' }],
      });
      expect(result).toMatchObject({ ok: true, steps: 6, minutes: 6 });
      const composite = ctx.persistence.saved[0];
      expect(composite).toMatchObject({ name: 'HIIT Blast', isSequence: true, category: 'cardio', templateType: 'routine' });
      expect(composite.steps.map((step) => `${step.name}:${step.duration}${step.unit}`)).toEqual(['Jog:120sec', 'Sprint:45sec', 'Recover:15sec', 'Jog:120sec', 'Sprint:45sec', 'Recover:15sec']);
      expect(() => featureTool(ctx, 'create_composite').run({ name: 'X', items: [{ block: 'Missing' }] })).toThrow(/no timer card/);

      ctx.rooms = { currentRoom: null, handleCreateRoom: vi.fn(async () => {}) };
      const createRoom = tool(ctx, 'create_room');
      expect(await createRoom.run({ name: 'Squad', items: [{ block: 'Sprint', repeat: 3 }] })).toMatchObject({ ok: true, steps: 3 });
      const roomData = ctx.rooms.handleCreateRoom.mock.calls[0][0];
      expect(roomData).toMatchObject({ timerType: 'composite', duration: 135 });
      await createRoom.run({ name: 'Solo', timer_card: 'Recover' });
      expect(ctx.rooms.handleCreateRoom.mock.calls[1][0]).toMatchObject({ timerType: 'single', duration: 60 });
    });

    it('adds world clocks only for valid time zones', async () => {
      const ctx = makeFeatureCtx();
      ctx.settings.showWorldClocks = false;
      await expect(featureTool(ctx, 'world_clocks').run({ action: 'add', city: 'Nowhere', timezone: 'Mars/Base' })).rejects.toThrow(/timezone/);
      const result = await featureTool(ctx, 'world_clocks').run({ action: 'add', city: 'Berlin', timezone: 'Europe/Berlin' });
      expect(result.clocks.map((clock) => clock.city)).toContain('Berlin');
      expect(JSON.parse(localStorage.getItem('worldClocks')).at(-1)).toEqual({ city: 'Berlin', tz: 'Europe/Berlin' });
    });
  });

  it('trims chat history at user turns so tool calls stay paired', () => {
    const history = [...toolTurn, { role: 'assistant', content: 'ok', toolCalls: [] }, { role: 'user', content: 'next' }];
    expect(trimHistory(history, 1)).toEqual([{ role: 'user', content: 'next' }]);
    expect(trimHistory(history, 2)).toHaveLength(history.length);
  });

  it('retries with reasoning_effort none when the model requires it for tools', async () => {
    const bodies = [];
    const fetchImpl = vi.fn(async (url, init) => {
      bodies.push(JSON.parse(init.body));
      if (bodies.length === 1) return { ok: false, status: 400, statusText: 'Bad Request', json: async () => ({ error: { message: "function tools conflict with the default 'reasoning_effort'" } }) };
      return { ok: true, json: async () => ({ choices: [{ message: { role: 'assistant', content: 'ok' } }] }) };
    });
    const args = { providerId: 'openai', apiKey: 'k', model: 'reasoner-x', baseUrl: 'https://example.test/v1', system: 's', messages: [{ role: 'user', content: 'hi' }], tools: [{ name: 't', description: 'd', parameters: { type: 'object', properties: {} } }], fetchImpl };
    expect((await chatCompletion(args)).content).toBe('ok');
    expect(bodies[0].reasoning_effort).toBeUndefined();
    expect(bodies[1].reasoning_effort).toBe('none');
    await chatCompletion(args);
    expect(bodies[2].reasoning_effort).toBe('none');
  });

  it('requires an OpenAI key and surfaces API errors for images', async () => {
    await expect(generateImage({ apiKey: '', model: 'gpt-image-2', prompt: 'x' })).rejects.toThrow(/OpenAI API key/);
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 400, statusText: 'Bad Request', json: async () => ({ error: { message: 'unsafe prompt' } }) }));
    await expect(generateImage({ apiKey: 'k', model: 'gpt-image-2', prompt: 'x', fetchImpl })).rejects.toThrow(/unsafe prompt/);
  });

  it('drops Whisper non-speech markers from transcripts', () => {
    expect(cleanTranscript(' [BLANK_AUDIO] ')).toBe('');
    expect(cleanTranscript('(music) Start a  timer [noise]')).toBe('Start a timer');
  });
});
