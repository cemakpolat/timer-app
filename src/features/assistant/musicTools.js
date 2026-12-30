import { AMBIENT_SOUNDS } from '../../utils/constants';

const norm = (value) => String(value ?? '').trim().toLowerCase();
const REPEAT_MODES = ['sequential', 'random', 'repeat-one'];

// Built-in sounds plus the user's library and uploaded tracks, as { name, value }.
export function listMusicTracks({ customMusicFiles = [], musicSelections = [] }) {
  return [
    ...AMBIENT_SOUNDS.filter((sound) => sound.name !== 'None').map((sound) => ({ name: sound.name, value: sound.name, source: 'built-in' })),
    ...musicSelections.filter((item) => item?.selectionId).map((item) => ({ name: item.name || item.selectionId, value: `library_${item.selectionId}`, source: 'library' })),
    ...customMusicFiles.filter((file) => file?.id).map((file) => ({ name: file.name || file.id, value: `custom_${file.id}`, source: 'upload' })),
  ];
}

/**
 * Tools for the header music player. `getCtx()` returns
 * { player, customMusicFiles, musicSelections, ambientSound }.
 */
export function buildMusicTools(getCtx) {
  return [
    {
      name: 'list_music',
      description: 'List playable ambient sounds and music tracks (built-in, library and uploads).',
      parameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
      run: () => {
        const ctx = getCtx();
        return { playing: ctx.ambientSound && ctx.ambientSound !== 'None' ? ctx.ambientSound : null, tracks: listMusicTracks(ctx) };
      },
    },
    {
      name: 'play_music',
      description: 'Play an ambient sound or music track by name (e.g. "Relaxing Rain", "Fireplace", "Lo-fi Beat"). Use "None" to stop.',
      parameters: {
        type: 'object',
        properties: { track: { type: 'string', description: 'Track name or value from list_music.' } },
        required: ['track'],
        additionalProperties: false,
      },
      run: async ({ track }) => {
        const ctx = getCtx();
        if (norm(track) === 'none') {
          ctx.player.clearCurrentPlaybackSelection();
          return { ok: true, playing: null };
        }
        const tracks = listMusicTracks(ctx);
        const wanted = norm(track);
        const match = tracks.find((item) => norm(item.value) === wanted)
          || tracks.find((item) => norm(item.name) === wanted)
          || tracks.find((item) => norm(item.name).includes(wanted));
        if (!match) throw new Error(`No track "${track}". Use list_music.`);
        const started = await ctx.player.selectAndPlayAmbientValue(match.value);
        // Browsers may block audio until the user interacts with the page.
        return started === false
          ? { ok: false, error: 'Playback could not start (the browser may need a tap on the page first).', track: match.name }
          : { ok: true, playing: match.name };
      },
    },
    {
      name: 'control_music',
      description: 'Pause, resume, stop, or skip the current music, or set the playlist order (sequential, random, repeat-one).',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['pause', 'resume', 'stop', 'next', 'previous', 'set_order'] },
          order: { type: 'string', enum: REPEAT_MODES, description: 'Playlist order (set_order).' },
        },
        required: ['action'],
        additionalProperties: false,
      },
      run: async ({ action, order }) => {
        const { player, ambientSound } = getCtx();
        if (action === 'set_order') {
          if (!REPEAT_MODES.includes(order)) throw new Error(`order must be one of ${REPEAT_MODES.join(', ')}.`);
          player.setHeaderMusicRepeatMode(order);
          return { ok: true, order };
        }
        const actions = {
          pause: player.pauseCurrentPlayback,
          resume: () => player.resumeSelectedAmbient(ambientSound),
          stop: player.stopCurrentPlayback,
          next: player.skipToNextSong,
          previous: player.skipToPreviousSong,
        };
        if (!actions[action]) throw new Error('Unknown action.');
        await actions[action]();
        return { ok: true, action };
      },
    },
  ];
}
