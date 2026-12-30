# AI assistant

An optional chat assistant that operates the app for you. Turn it on in
**Settings → AI Assistant**: pick a provider, paste your API key and choose a model. A
chat button then appears in the bottom-right corner, and the chat opens from the bottom of the
screen. Code lives in [`src/features/assistant/`](../src/features/assistant/).

## What it can do

The assistant has two layers. It never changes the app's code.

**Layer 1: operate the app.** Everything is done through tools; the assistant has no
other access to the app.

| Area | Tools |
| --- | --- |
| State and options | `get_app_state`, `list_options` (themes, weather effects, sounds, scenes, backgrounds, routines, room templates, design presets, timer visualizations, break reminders, ambience presets, timer cards, slideshows, slide transitions, alarm sounds, world clocks) |
| Navigation | `navigate` (tabs and panels), `open_view` (info, world clocks, feedback, any settings page) |
| Timers | `start_timer`, `start_interval`, `start_stopwatch`, `start_sequence`, `start_routine`, `control_timer` (pause, resume, restart, stop; also for the stopwatch), `set_active_scene`, `open_in_builder` (load steps into the sequence builder) |
| Timer cards | `list_timer_cards`, `create_timer_card`, `update_timer_card` (name, length, colour, group, scene), `delete_timer_card`, `start_timer_card`, `timer_card_group` (rename, recolour, delete a group), `create_composite` (save a sequence like the Composite builder: new steps plus existing timer cards as blocks, repeat counts, rounds, category, difficulty, session type, room compatibility) |
| Focus rooms | `list_rooms`, `create_room` (single timer, saved routine or composite, a timer card, or a new sequence of steps and blocks), `join_room`, `leave_room`, `send_room_message`, `room_timer`, `get_room_messages`, `room_settings` (owner), `share_room` (invite link, calendar file, Google Calendar), `delete_room` (owner, needs confirmation) |
| Look, sound and display | `set_theme`, `set_weather_effect`, `set_background`, `set_volume`, `apply_design`, `design_preset`, `set_display` (timer style, clean mode, theme opacity, corner radius), `set_colors` (background, card, accent, text and status colours; `reset` clears them), `slideshow` (create, start, stop, rename, retime, add or remove images and videos, delete), `configure_break_reminders` (including pause during a timer), `set_fullscreen` |
| Progress | `get_progress` (streak, history, achievements, daily challenge, monthly stats, suggestions, time capsules; sealed messages stay hidden), `create_time_capsule` |
| World clocks | `world_clocks` (list, add, remove, analog or digital style, open, time in any time zone) |
| Sharing and data | `share_timer` (current timer or a card group), `export_data`, `manage_uploads` (list, rename, delete uploaded images, videos and music) |
| Preferences | `set_preferences` (alarm sound, auto-repeat, video loop fade, video audio, room display name, favourite weather effects), `enable_notifications` |
| Media libraries | `media_sources` (list, connect, refresh, remove online image, video and music sources; a new source must pass the media policy check), `music_library` (list available tracks, add, remove, reorder the playlist) |
| Music (from the header player) | `list_music`, `play_music`, `control_music` (including play order: sequential, random, repeat one) |
| Ambience presets | `apply_ambience_preset` |

**Layer 2: create content as data.** Content is validated before it is saved to
`localStorage`. You can turn this layer off with **Allow creating content**.

- `create_theme`: a custom colour theme (hex colours only).
- `create_scene`: an immersive scene. The background may only be colours or CSS gradients;
  `url()` is rejected.
- `create_routine`: a saved multi-step routine.
- `update_theme`: edits a custom theme. Built-in themes cannot be edited; the assistant creates a variant instead.
- `update_routine`: edits a custom routine. A built-in routine is saved as a custom copy.
- `save_ambience_preset`: a named combination of weather, sound, theme, background and volume.
- `delete_custom_item`: deletes content you created.
- `generate_image`: creates an image and saves it to **Settings → Background Images**, the same
  gallery as uploads. You or the assistant can then select it, add it to a slideshow, rename it or
  delete it. By default it also becomes the background. See [Image generation](#image-generation).

Tool rules:

- Each tool validates its input and returns `{ ok: false, error }` when something is wrong,
  so the model can correct itself.
- One request runs at most 12 model calls.

What the assistant can't do: anything that needs a file from your device (uploading images,
videos or music, importing a backup, choosing a local folder). Fullscreen also needs a direct
click in most browsers; if it's blocked, the assistant opens the settings menu so you can click
**Enter Fullscreen**.

## Image generation

- Only OpenAI offers an image API the browser can call directly, so images always use the
  **OpenAI key**, whichever provider runs the chat. With another chat provider, enter the
  OpenAI key under **Image generation**.
- Model: `gpt-image-2` by default (`POST /images/generations`); any image model ID can be typed.
  The OpenAI **Base URL / proxy** is used here too.
- Requires **Allow creating content** and **Image generation** to be on, plus an OpenAI key.
  Otherwise the tool isn't offered to the model.
- Sizes: landscape 1536×1024 (default), square 1024×1024, portrait 1024×1536.
- Images are stored on this device in IndexedDB, like uploaded backgrounds. Generation is
  billed to your OpenAI account.
- Not supported: Anthropic and DeepSeek have no image API. Qwen image models need a
  workspace-specific endpoint and return 24-hour links that browsers may block (CORS).

## Providers

| Provider | API | Default models |
| --- | --- | --- |
| OpenAI | Chat Completions | `gpt-6.2-sol`, `gpt-6.3-astra`, `gpt-6.1-terra`, `gpt-6-luna` |
| Anthropic | Messages | `claude-sonnet-5-6`, `claude-opus-5-6`, `claude-haiku-5-5`, `claude-fable-5-2` |
| DeepSeek | OpenAI-compatible | `deepseek-flash`, `deepseek-v4-pro` |
| Qwen (Alibaba Model Studio) | OpenAI-compatible, international or China region | `qwen4-max`, `qwen3.7-plus`, `qwen-plus` |

- **Test connection & load models** lists every model your key can use.
- You can also type any model ID.
- Requests go straight from the browser to the provider.
- If a provider blocks browser (CORS) requests, set **Base URL / proxy** to a compatible
  gateway. The same field accepts Qwen workspace URLs.
- Thinking and reasoning blocks (Anthropic thinking, DeepSeek `reasoning_content`) are sent
  back unchanged between tool calls, as the providers require.
- Some OpenAI reasoning models (for example `gpt-6-luna`) only accept function tools in Chat
  Completions with reasoning turned off. When the API says so, the request is retried once with
  `reasoning_effort: "none"`, and that setting is remembered for the model until the page reloads.

## Voice input

The microphone button records speech and puts the transcript into the text box, so you can
check it before sending. With **Speech engine: Automatic**, the first available engine is used:

1. **On-device Whisper.** Speech is transcribed locally by
   [whisper.cpp](https://github.com/ggml-org/whisper.cpp) compiled to WebAssembly, via
   [transcribe.js](https://github.com/transcribe-js/transcribe.js) (`@transcribe/transcriber`,
   `@transcribe/shout`). Audio never leaves the device.
   - The selected model (31–57 MB, from
     [huggingface.co/ggerganov/whisper.cpp](https://huggingface.co/ggerganov/whisper.cpp))
     downloads on first use and is cached in the browser (Cache Storage, `ff-whisper-models`).
   - The ~1.5 MB WASM bundle is loaded only when needed and is not precached by the service
     worker.
   - This engine needs a cross-origin isolated page. The app sends
     `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless`
     from Firebase Hosting ([`firebase.json`](../firebase.json)) and from the Vite dev and
     preview servers ([`vite.config.mjs`](../vite.config.mjs)).
   - Browsers without `credentialless` support (currently Safari) fall back to the next engine.
2. **OpenAI Whisper API** (`whisper-1`), if an OpenAI key is saved.
3. **Browser speech recognition** (Web Speech API), where the browser provides it.

## Privacy

- API keys are stored only in this browser, under the `assistantApiKeys` key in
  `localStorage`.
- Keys are sent only to the provider you selected, or to your proxy.
- Keys are excluded from **Data & Backup** exports and imports.
- Each request sends to the provider:
  - your messages
  - a short summary of the app state (current tab, timer, theme, weather, room name)
  - the tool results
- Usage is billed to your provider account.

## Adding a tool

Tools are plain objects:

```js
{ name, description, parameters /* JSON Schema */, run(args) }
```

Each group of tools is registered by the component that owns the state it controls:

- `useAssistantToolGroup('app', buildAppTools, ctx)` in [`App.js`](../src/App.js)
- `useAssistantToolGroup('music', buildMusicTools, ctx)` in
  [`Header.js`](../src/components/Header.js)

Tools always read the latest state through `getCtx()`. To add a tool:

1. Add it to [`appTools.js`](../src/features/assistant/appTools.js) (core controls) or [`featureTools.js`](../src/features/assistant/featureTools.js) (feature management), validating every input.
2. Add a test to [`assistant.test.js`](../src/__tests__/assistant.test.js).

## Third-party licences

- transcribe.js (`@transcribe/transcriber`, `@transcribe/shout`): MIT
- whisper.cpp: MIT
- Whisper model weights (OpenAI): MIT
