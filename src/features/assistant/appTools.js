import { AMBIENT_SOUNDS } from '../../utils/constants';
import { WEATHER_EFFECT_OPTIONS, DEFAULT_WEATHER_CONFIG } from '../../utils/weatherEffects';
import { getTotalDurationSec } from '../../utils/duration';
import { SLIDE_TRANSITION_OPTIONS } from '../../utils/slideTransitions';
import { SCENES } from '../timer/scenes';
import { getAllTimers, saveCustomTimer, deleteCustomTimer, getCustomTimers } from '../../services/timerService';
import { WORKOUT_TEMPLATES } from '../../services/workoutTemplates';
import { ROOM_TEMPLATES } from '../../services/roomTemplates';
import { DESIGN_JSON_SCHEMA, DESIGN_PRESETS } from '../../design/designSchema';
import { DESIGN_TOOL_DESCRIPTION } from '../../design/designApi';
import { getRegisteredTools } from './toolRegistry';
import {
  isHexColor,
  saveCustomScene,
  deleteCustomScene,
  getCustomScenes,
  getAmbiencePresets,
  findAmbiencePreset,
  saveAmbiencePreset,
  deleteAmbiencePreset,
} from './contentStore';

export const MAIN_TABS = ['rooms', 'timer', 'routines'];
export const FEATURE_PANELS = ['none', 'interval', 'timerblocks', 'stopwatch', 'composite', 'achievements'];
export const TIMER_VISUALIZATIONS = ['default', 'compact', 'minimal', 'cardStack', 'timeline'];
export const ROOM_TAGS = ['work', 'study', 'creative', 'fitness', 'wellness', 'other'];
const SETTINGS_VIEWS = ['main', 'design', 'themes', 'timerVisualization', 'backgroundImages', 'weather', 'sound', 'breakReminders', 'data', 'assistant'];
const STEP_TYPES = ['work', 'rest', 'warmup', 'cooldown', 'cardio', 'strength', 'flexibility', 'focus', 'break'];

const WEATHER_IDS = WEATHER_EFFECT_OPTIONS.map((effect) => effect.id);

const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
const num = (description, extra = {}) => ({ type: 'number', description, ...extra });
const bool = (description) => ({ type: 'boolean', description });
const obj = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false });

const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value)));
const norm = (value) => String(value ?? '').trim().toLowerCase();
const toast = (message, type = 'success') => window.dispatchEvent(new CustomEvent('app-toast', { detail: { message, type, ttl: 2500 } }));

const findByName = (items, query, getName = (item) => item.name, getId = (item) => item.id) => {
  const wanted = norm(query);
  if (!wanted) return null;
  return items.find((item) => norm(getId(item)) === wanted)
    || items.find((item) => norm(getName(item)) === wanted)
    || items.find((item) => norm(getName(item)).includes(wanted))
    || null;
};

const requireHex = (value, field) => {
  if (!isHexColor(value)) throw new Error(`${field} must be a hex colour like #1e293b.`);
  return value.trim();
};

const listRoutines = () => {
  const seen = new Set();
  return [...getAllTimers(), ...WORKOUT_TEMPLATES]
    .filter((item) => Array.isArray(item.exercises) && item.exercises.length)
    .filter((item) => (seen.has(item.id) ? false : seen.add(item.id)));
};

const resolveScene = (scene) => {
  if (!scene || scene === 'none') return 'none';
  if (SCENES[scene]) return scene;
  const match = Object.entries(SCENES).find(([, value]) => norm(value.name) === norm(scene));
  if (!match) throw new Error(`Unknown scene "${scene}". Use list_options with category "scenes".`);
  return match[0];
};

const normalizeSteps = (steps) => {
  if (!Array.isArray(steps) || !steps.length) throw new Error('steps must contain at least one step.');
  if (steps.length > 60) throw new Error('A routine can have at most 60 steps.');
  return steps.map((step, index) => {
    const seconds = Math.round(Number(step.duration_seconds));
    if (!Number.isFinite(seconds) || seconds < 1 || seconds > 4 * 3600) throw new Error(`Step ${index + 1} needs duration_seconds between 1 and 14400.`);
    const isRest = step.type === 'rest' || step.type === 'break';
    const color = isHexColor(step.color) ? step.color : (isRest ? '#3b82f6' : '#ef4444');
    return {
      name: String(step.name || `Step ${index + 1}`).slice(0, 60),
      duration: seconds,
      unit: 'sec',
      type: step.type || 'work',
      color,
      accent: color,
      ...(step.scene ? { scene: resolveScene(step.scene) } : {}),
    };
  });
};

const stepSchema = obj({
  name: str('Step name, e.g. "Push-ups" or "Focus".'),
  duration_seconds: num('Step length in seconds.'),
  type: str('Step type.', { enum: STEP_TYPES }),
  color: str('Optional hex colour.'),
  scene: str('Optional scene id or name shown during the step.'),
}, ['name', 'duration_seconds']);

// A composite item is either a new step or a reference to a timer card ("block"); cards that are
// sequences expand into their own steps.
const compositeItemSchema = obj({
  block: str('Timer card name or index to reuse as a block (list_timer_cards). Leave out to define a new step.'),
  name: str('New step name.'),
  duration_seconds: num('New step length in seconds.'),
  type: str('New step type.', { enum: STEP_TYPES }),
  color: str('Optional hex colour.'),
  scene: str('Optional scene id or name.'),
  repeat: num('Repeat this item N times in a row (default 1).'),
});

const blockSteps = (card) => {
  const toSeconds = (item) => Math.round(Number(item.duration) * (['sec', 'seconds'].includes(item.unit) ? 1 : 60));
  const source = card.isSequence || Array.isArray(card.exercises) ? (card.steps || card.exercises || []) : [card];
  return source.map((item) => ({ ...item, duration: toSeconds(item), unit: 'sec', type: item.type || 'work', accent: item.accent || item.color }));
};

const composeSteps = (items, saved = [], rounds = 1) => {
  if (!Array.isArray(items) || !items.length) throw new Error('Give at least one item (a new step or a timer card block).');
  const once = items.flatMap((item, index) => {
    let steps;
    if (item.block !== undefined && item.block !== '') {
      const query = String(item.block);
      const card = (/^\d+$/.test(query) && saved[Number(query)]) || findByName(saved, query, (entry) => entry.name, (entry) => entry.name);
      if (!card) throw new Error(`Item ${index + 1}: no timer card "${query}". Use list_timer_cards.`);
      steps = blockSteps(card);
    } else {
      steps = normalizeSteps([item]);
    }
    const repeat = clamp(Math.round(Number(item.repeat) || 1), 1, 20);
    return Array.from({ length: repeat }, () => steps).flat();
  });
  const all = Array.from({ length: clamp(Math.round(Number(rounds) || 1), 1, 20) }, () => once).flat();
  if (all.length > 60) throw new Error('A composite can have at most 60 steps.');
  return all.map((step) => ({ ...step }));
};

export function getAppStateSnapshot(ctx) {
  const { settings, timer, rooms, persistence, navigation, media, breakReminders } = ctx;
  const room = rooms.currentRoom;
  return {
    navigation: { tab: navigation.activeMainTab, panel: navigation.activeFeatureTab || 'none' },
    timer: {
      mode: timer.mode,
      running: timer.isRunning,
      secondsLeft: timer.time,
      routine: timer.seqName || null,
      step: timer.mode === 'sequence' ? timer.currentStep + 1 : null,
      scene: timer.activeScene,
    },
    room: room ? {
      id: room.id,
      name: room.name,
      participants: Array.isArray(room.participants) ? room.participants.length : Object.keys(room.participants || {}).length,
      timerRunning: Boolean(room.timer && room.timer.endsAt > Date.now()),
    } : null,
    look: {
      theme: settings.theme?.name,
      weatherEffect: settings.weatherEffect,
      backgroundImage: media.background?.images?.selectedBackgroundId,
      backgroundVideo: media.background?.videos?.selectedVideoId,
      timerVisualization: persistence.timerVisualization,
      cleanMode: Boolean(persistence.cleanMode),
      themeOpacityPercent: Math.round((Number(settings.themeOpacity) || 1) * 100),
    },
    sound: {
      ambient: settings.ambientSoundType,
      ambientVolumePercent: Math.round((settings.ambientVolume || 0) * 100),
      alarmVolumePercent: Math.round((settings.alarmVolume || 0) * 100),
    },
    breakRemindersEnabled: Boolean(breakReminders.breakReminderSettings?.enabled),
    progress: { streakDays: persistence.currentStreak, completedSessions: persistence.totalCompletions },
  };
}

function listOptions(ctx, category) {
  const { settings, media } = ctx;
  switch (category) {
    case 'themes':
      return settings.themes.map((theme) => ({ name: theme.name, custom: theme.isDefault === false }));
    case 'weather_effects':
      return WEATHER_EFFECT_OPTIONS.map((effect) => ({ id: effect.id, name: effect.name, category: effect.category }));
    case 'ambient_sounds':
      return AMBIENT_SOUNDS.map((sound) => sound.name);
    case 'scenes':
      return Object.entries(SCENES).map(([id, scene]) => ({ id, name: scene.name, emoji: scene.emoji }));
    case 'background_images':
      return media.background.images.getAllBackgroundImages().map((image) => ({ id: image.id, name: image.name }));
    case 'background_videos':
      return media.background.videos.getAllBackgroundVideos().map((video) => ({ id: video.id, name: video.name }));
    case 'routines':
      return listRoutines().map((routine) => ({
        id: routine.id,
        name: routine.name,
        minutes: Math.round(getTotalDurationSec(routine.exercises, 'sec') / 60),
        custom: routine.metadata?.source === 'custom',
      }));
    case 'room_templates':
      return ROOM_TEMPLATES.map((template) => ({ id: template.id, name: template.name, tag: template.tag, minutes: Math.round(template.duration / 60) }));
    case 'design_presets':
      return Object.entries(DESIGN_PRESETS).map(([id, preset]) => ({ id, label: preset.label }));
    case 'timer_visualizations':
      return TIMER_VISUALIZATIONS;
    case 'break_reminders':
      return (ctx.breakReminders.BREAK_REMINDERS || []).map((reminder) => {
        const state = ctx.breakReminders.breakReminderSettings?.reminders?.find((item) => item.id === reminder.id);
        return { id: reminder.id, label: reminder.label, active: state?.active !== false, intervalMin: state?.intervalMin ?? reminder.defaultIntervalMin };
      });
    case 'ambience_presets':
      return getAmbiencePresets().map((preset) => preset.name);
    case 'timer_cards':
      return (ctx.persistence.saved || []).map((card, index) => ({ index, name: card.name, group: card.group || 'Custom' }));
    case 'slideshows':
      return (media.background.slides.slideSets || []).map((set) => ({ id: set.id, name: set.name, items: (set.mediaItems || []).length }));
    case 'slide_transitions':
      return SLIDE_TRANSITION_OPTIONS.map((option) => ({ value: option.value, label: option.label }));
    case 'alarm_sounds':
      return ['bell', 'chime', 'silent'];
    case 'world_clocks':
      try { return JSON.parse(localStorage.getItem('worldClocks')) || []; } catch { return []; }
    default:
      throw new Error(`Unknown category "${category}".`);
  }
}

const OPTION_CATEGORIES = ['themes', 'weather_effects', 'ambient_sounds', 'scenes', 'background_images', 'background_videos', 'routines', 'room_templates', 'design_presets', 'timer_visualizations', 'break_reminders', 'ambience_presets', 'timer_cards', 'slideshows', 'slide_transitions', 'alarm_sounds', 'world_clocks'];

function setBackground(ctx, { type, id }) {
  const { images, videos, slides } = ctx.media.background;
  if (type === 'none') {
    images.setSelectedBackgroundId('None');
    videos.setSelectedVideoId('None');
    slides.setActiveSlideSetId?.(null);
    return { ok: true, background: 'none' };
  }
  if (type === 'image') {
    const image = findByName(images.getAllBackgroundImages(), id);
    if (!image) throw new Error(`No background image "${id}". Use list_options "background_images".`);
    videos.setSelectedVideoId('None');
    slides.setActiveSlideSetId?.(null);
    images.setSelectedBackgroundId(image.id);
    return { ok: true, image: image.name };
  }
  if (type === 'video') {
    const video = findByName(videos.getAllBackgroundVideos(), id);
    if (!video) throw new Error(`No background video "${id}". Use list_options "background_videos".`);
    images.setSelectedBackgroundId('None');
    slides.setActiveSlideSetId?.(null);
    videos.setSelectedVideoId(video.id);
    return { ok: true, video: video.name };
  }
  throw new Error('type must be image, video or none.');
}

function setWeather(ctx, { effect, color, opacity, velocity }) {
  const { settings } = ctx;
  const id = WEATHER_IDS.includes(effect) ? effect : findByName(WEATHER_EFFECT_OPTIONS, effect)?.id;
  if (!id) throw new Error(`Unknown weather effect "${effect}". Use list_options "weather_effects".`);
  settings.setWeatherEffect(id);
  if (color !== undefined || opacity !== undefined || velocity !== undefined) {
    const current = settings.weatherConfig?.[id] || DEFAULT_WEATHER_CONFIG[id] || {};
    const next = { ...current };
    if (color !== undefined) next.color = requireHex(color, 'color');
    if (opacity !== undefined) next.opacity = clamp(opacity, 0, 1);
    if (velocity !== undefined) next.velocity = clamp(velocity, 0.1, 3);
    settings.setWeatherConfig({ ...settings.weatherConfig, [id]: next });
  }
  return { ok: true, effect: id };
}

function setTheme(ctx, name) {
  const theme = findByName(ctx.settings.themes, name, (item) => item.name, (item) => item.name);
  if (!theme) throw new Error(`No theme "${name}". Use list_options "themes".`);
  ctx.settings.setTheme(theme);
  return { ok: true, theme: theme.name };
}

// Music playback lives in the header player, which registers its own play_music tool.
const playTrack = async (track) => {
  const tool = getRegisteredTools().find((item) => item.name === 'play_music');
  return tool ? tool.run({ track }) : null;
};

async function applyAmbiencePreset(ctx, preset) {
  const applied = [];
  if (preset.theme) { setTheme(ctx, preset.theme); applied.push('theme'); }
  if (preset.designPreset && DESIGN_PRESETS[preset.designPreset]) { ctx.design.applyPreset(preset.designPreset); applied.push('design'); }
  if (preset.weatherEffect) { setWeather(ctx, { effect: preset.weatherEffect, ...(preset.weather || {}) }); applied.push('weather'); }
  if (preset.backgroundVideo && preset.backgroundVideo !== 'None') { setBackground(ctx, { type: 'video', id: preset.backgroundVideo }); applied.push('background'); }
  else if (preset.backgroundImage) { setBackground(ctx, { type: preset.backgroundImage === 'None' ? 'none' : 'image', id: preset.backgroundImage }); applied.push('background'); }
  if (preset.ambientSound) {
    const played = await playTrack(preset.ambientSound);
    if (!played) ctx.settings.setAmbientSoundType(preset.ambientSound);
    applied.push('sound');
  }
  if (typeof preset.ambientVolume === 'number') { ctx.settings.setAmbientVolume(clamp(preset.ambientVolume, 0, 1)); }
  return applied;
}

/**
 * Tools for the app root. `getCtx()` returns the latest app objects:
 * { settings, design, navigation, persistence, media, progress, timer, breakReminders, library, rooms, assistant }
 * `assistant.allowCreate` gates the Level-2 creation tools.
 */
export function buildAppTools(getCtx) {
  const ctx = () => getCtx();

  const tools = [
    {
      name: 'get_app_state',
      description: 'Read the current state of the app: open tab, timer, focus room, theme, scene/weather, background, sound, progress.',
      parameters: obj(),
      run: () => getAppStateSnapshot(ctx()),
    },
    {
      name: 'list_options',
      description: 'List valid choices for a category before setting them (themes, weather effects, sounds, scenes, backgrounds, routines, room templates, design presets, timer visualizations, break reminders, ambience presets, timer cards, slideshows, slide transitions, alarm sounds, world clocks).',
      parameters: obj({ category: str('What to list.', { enum: OPTION_CATEGORIES }) }, ['category']),
      run: ({ category }) => ({ category, options: listOptions(ctx(), category) }),
    },
    {
      name: 'navigate',
      description: 'Switch the main tab (rooms, timer, routines) and optionally open a timer panel (interval, timerblocks, stopwatch, composite builder, achievements).',
      parameters: obj({ tab: str('Main tab.', { enum: MAIN_TABS }), panel: str('Optional panel.', { enum: FEATURE_PANELS }) }, ['tab']),
      run: ({ tab, panel }) => {
        const { navigation } = ctx();
        if (!MAIN_TABS.includes(tab)) throw new Error('Unknown tab.');
        navigation.setActiveMainTab(tab);
        if (panel !== undefined) navigation.setActiveFeatureTab(panel === 'none' ? null : panel);
        return { ok: true, tab, panel: panel || null };
      },
    },
    {
      name: 'open_view',
      description: 'Open a dialog or settings page: info, world_clocks, feedback, or settings (optionally a settings page).',
      parameters: obj({
        view: str('What to open.', { enum: ['info', 'world_clocks', 'feedback', 'settings'] }),
        settings_page: str('Settings page when view is settings.', { enum: SETTINGS_VIEWS }),
      }, ['view']),
      run: ({ view, settings_page: page }) => {
        const { settings } = ctx();
        if (view === 'info') settings.setShowInfoModal(true);
        else if (view === 'world_clocks') settings.setShowWorldClocks(true);
        else if (view === 'feedback') settings.setShowFeedbackModal(true);
        else if (view === 'settings') {
          settings.setSettingsView(SETTINGS_VIEWS.includes(page) ? page : 'main');
          settings.setShowSettings(true);
        } else throw new Error('Unknown view.');
        return { ok: true };
      },
    },

    // ---- Timers ----
    {
      name: 'start_timer',
      description: 'Start a single countdown. Give the length in minutes and/or seconds; optionally show an immersive scene.',
      parameters: obj({ minutes: num('Minutes.'), seconds: num('Extra seconds.'), scene: str('Optional scene id or name.') }),
      run: ({ minutes = 0, seconds = 0, scene }) => {
        const total = Math.round(Number(minutes) * 60 + Number(seconds));
        if (!Number.isFinite(total) || total < 1 || total > 24 * 3600) throw new Error('Duration must be between 1 second and 24 hours.');
        const c = ctx();
        c.navigation.setActiveMainTab('timer');
        c.timer.startTimer(total, resolveScene(scene));
        return { ok: true, seconds: total };
      },
    },
    {
      name: 'start_interval',
      description: 'Start an interval (HIIT/Tabata style) timer with work and rest phases repeated for a number of rounds.',
      parameters: obj({ work_seconds: num('Work phase seconds.'), rest_seconds: num('Rest phase seconds.'), rounds: num('Number of rounds.') }, ['work_seconds', 'rest_seconds', 'rounds']),
      run: async ({ work_seconds: work, rest_seconds: rest, rounds }) => {
        const c = ctx();
        c.timer.setWork(clamp(Math.round(work), 1, 3600));
        c.timer.setRest(clamp(Math.round(rest), 0, 3600));
        c.timer.setRounds(clamp(Math.round(rounds), 1, 100));
        c.navigation.setActiveMainTab('timer');
        c.navigation.setActiveFeatureTab('interval');
        // startInterval reads `work` from React state, so wait for the setters to commit.
        await new Promise((resolve) => setTimeout(resolve, 50));
        ctx().timer.startInterval();
        return { ok: true };
      },
    },
    {
      name: 'start_stopwatch',
      description: 'Start the stopwatch.',
      parameters: obj(),
      run: () => {
        const c = ctx();
        c.navigation.setActiveMainTab('timer');
        c.navigation.setActiveFeatureTab('stopwatch');
        c.timer.startStopwatch();
        return { ok: true };
      },
    },
    {
      name: 'start_sequence',
      description: 'Start a one-off multi-step timer (e.g. 25 min focus, 5 min break, ...). Use create_routine to save it instead.',
      parameters: obj({ name: str('Sequence name.'), steps: { type: 'array', items: stepSchema } }, ['steps']),
      run: ({ name, steps }) => {
        const exercises = normalizeSteps(steps);
        ctx().timer.startRoutine({ name: name || 'Assistant sequence', exercises });
        return { ok: true, steps: exercises.length, totalSeconds: getTotalDurationSec(exercises, 'sec') };
      },
    },
    {
      name: 'start_routine',
      description: 'Start a saved routine or workout by id or name (see list_options "routines"). Inside a focus room it starts for the room.',
      parameters: obj({ routine: str('Routine id or name.') }, ['routine']),
      run: ({ routine }) => {
        const match = findByName(listRoutines(), routine);
        if (!match) throw new Error(`No routine "${routine}". Use list_options "routines".`);
        ctx().timer.startRoutine(match);
        return { ok: true, routine: match.name };
      },
    },
    {
      name: 'control_timer',
      description: 'Pause, resume, restart or cancel the running local timer or stopwatch.',
      parameters: obj({ action: str('Action.', { enum: ['pause', 'resume', 'restart', 'cancel'] }) }, ['action']),
      run: ({ action }) => {
        const { timer } = ctx();
        const stopwatch = timer.mode === 'stopwatch';
        if (action === 'pause') {
          if (timer.isRunning) (stopwatch ? timer.toggleStopwatch : timer.toggleRunning)();
        } else if (action === 'resume') {
          if (timer.isRunning) throw new Error('Already running.');
          if (stopwatch) throw new Error('A paused stopwatch cannot be resumed; use start_stopwatch to start a new one.');
          if (timer.time > 0) timer.toggleRunning(); else throw new Error('Nothing to resume.');
        } else if (action === 'restart') {
          if (stopwatch) timer.resetStopwatch(); else timer.restartTimer();
        } else if (action === 'cancel') {
          (stopwatch ? timer.cancelStopwatch : timer.cancelTimer)();
        } else throw new Error('Unknown action.');
        return { ok: true, action };
      },
    },
    {
      name: 'set_active_scene',
      description: 'Change the immersive scene background of the running timer.',
      parameters: obj({ scene: str('Scene id or name, or "none".') }, ['scene']),
      run: ({ scene }) => {
        const id = resolveScene(scene);
        ctx().timer.setActiveScene(id);
        return { ok: true, scene: id };
      },
    },

    // ---- Focus rooms ----
    {
      name: 'list_rooms',
      description: 'Refresh and list public focus rooms.',
      parameters: obj(),
      run: async () => {
        await ctx().rooms.fetchRooms();
        await new Promise((resolve) => setTimeout(resolve, 50));
        const { rooms } = ctx();
        return {
          current: rooms.currentRoom ? { id: rooms.currentRoom.id, name: rooms.currentRoom.name } : null,
          rooms: (rooms.rooms || []).slice(0, 40).map((room) => ({
            id: room.id,
            name: room.name,
            tag: room.tag,
            participants: rooms.getParticipantCount ? rooms.getParticipantCount(room) : undefined,
            maxParticipants: room.maxParticipants,
            full: rooms.isRoomFull ? rooms.isRoomFull(room) : undefined,
          })),
        };
      },
    },
    {
      name: 'create_room',
      description: 'Create a focus room and join it. The room timer is one of: minutes (single timer), a saved routine or composite, a timer card, a new list of steps/blocks (items), or a template id.',
      parameters: obj({
        name: str('Unique room name.'),
        minutes: num('Single timer length in minutes.'),
        routine: str('Optional saved routine or composite id or name for a multi-step room.'),
        timer_card: str('Optional timer card name or index (list_timer_cards); sequence cards become multi-step rooms.'),
        items: { type: 'array', items: compositeItemSchema, description: 'Optional new sequence for the room: new steps and/or timer card blocks, in order.' },
        rounds: num('Repeat the items N times (default 1).'),
        template: str('Optional room template id (list_options "room_templates").'),
        tag: str('Room category.', { enum: ROOM_TAGS }),
        max_participants: num('Maximum participants (2-50).'),
        ambient_sound: str('Optional ambient sound name played in the room.'),
        ambient_auto_start: bool('Start the ambient sound automatically.'),
        scheduled_for: str('Optional ISO date-time to schedule the room for later.'),
      }, ['name']),
      run: async (args) => {
        const c = ctx();
        if (c.rooms.currentRoom) throw new Error('Leave the current room first (leave_room).');
        const template = args.template ? ROOM_TEMPLATES.find((item) => item.id === args.template) : null;
        if (args.template && !template) throw new Error(`Unknown template "${args.template}".`);
        const roomData = {
          name: String(args.name).trim().slice(0, 50),
          maxParticipants: clamp(args.max_participants || template?.maxParticipants || 10, 2, 50),
          creatorName: localStorage.getItem('userDisplayName') || undefined,
          tag: ROOM_TAGS.includes(args.tag) ? args.tag : (template?.tag || 'work'),
          ambientSound: null,
          ambientAutoStart: false,
          timerType: 'single',
          duration: template?.duration || 25 * 60,
        };
        if (!roomData.name) throw new Error('Room name is required.');
        if (template) Object.assign(roomData, { goal: template.goal, breakDuration: template.breakDuration, cycles: template.cycles, template: template.id });
        if (args.minutes) roomData.duration = clamp(Math.round(args.minutes * 60), 60, 8 * 3600);
        if ([args.routine, args.timer_card, args.items?.length].filter(Boolean).length > 1) throw new Error('Use only one of routine, timer_card or items.');
        const applySteps = (steps, source = {}) => {
          roomData.timerType = 'composite';
          roomData.compositeTimer = { ...source, name: source.name || roomData.name, steps, exercises: steps, isSequence: true };
          roomData.duration = getTotalDurationSec(steps);
        };
        if (args.routine) {
          const routine = findByName(listRoutines(), args.routine);
          if (!routine) throw new Error(`No routine or composite "${args.routine}".`);
          const steps = routine.exercises.map((step) => ({ ...step, unit: ['sec', 'seconds'].includes(step.unit) ? 'sec' : (step.unit || 'min'), accent: step.accent || step.color }));
          applySteps(steps, routine);
        }
        if (args.timer_card) {
          const steps = composeSteps([{ block: args.timer_card }], c.persistence.saved || []);
          if (steps.length > 1) applySteps(steps, { name: String(args.timer_card) });
          else roomData.duration = clamp(steps[0].duration, 60, 8 * 3600);
        }
        if (args.items?.length) applySteps(composeSteps(args.items, c.persistence.saved || [], args.rounds));
        if (args.ambient_sound) {
          const sound = findByName(AMBIENT_SOUNDS, args.ambient_sound, (item) => item.name, (item) => item.name);
          if (!sound) throw new Error(`Unknown ambient sound "${args.ambient_sound}".`);
          roomData.ambientSound = sound.name === 'None' ? null : sound.name;
          roomData.ambientAutoStart = args.ambient_auto_start !== false;
        }
        if (args.scheduled_for) {
          const when = Date.parse(args.scheduled_for);
          if (!Number.isFinite(when) || when <= Date.now()) throw new Error('scheduled_for must be a future ISO date-time.');
          roomData.scheduledFor = when;
        }
        if (!roomData.creatorName) delete roomData.creatorName;
        c.navigation.setActiveMainTab('rooms');
        await c.rooms.handleCreateRoom(roomData);
        return { ok: true, room: roomData.name, minutes: Math.round(roomData.duration / 60), steps: roomData.compositeTimer?.steps.length || 1 };
      },
    },
    {
      name: 'join_room',
      description: 'Join a focus room by id or name (use list_rooms first).',
      parameters: obj({ room: str('Room id or name.') }, ['room']),
      run: async ({ room }) => {
        const c = ctx();
        if (!c.rooms.rooms?.length) await c.rooms.fetchRooms();
        const match = findByName(ctx().rooms.rooms || [], room);
        if (!match) throw new Error(`No room "${room}". Use list_rooms.`);
        c.navigation.setActiveMainTab('rooms');
        await ctx().rooms.handleJoinRoom(match.id);
        return { ok: true, room: match.name };
      },
    },
    {
      name: 'leave_room',
      description: 'Leave the current focus room.',
      parameters: obj(),
      run: async () => {
        const { rooms } = ctx();
        if (!rooms.currentRoom) throw new Error('You are not in a room.');
        await rooms.handleCloseRoom();
        return { ok: true };
      },
    },
    {
      name: 'send_room_message',
      description: 'Send a chat message to the current focus room. Only send what the user asked to send.',
      parameters: obj({ text: str('Message text.') }, ['text']),
      run: async ({ text }) => {
        const { rooms } = ctx();
        if (!rooms.currentRoom) throw new Error('You are not in a room.');
        const message = String(text || '').trim().slice(0, 500);
        if (!message) throw new Error('Message is empty.');
        await rooms.sendMessage(message);
        return { ok: true };
      },
    },
    {
      name: 'room_timer',
      description: 'Start (owner only) or extend the timer of the current focus room.',
      parameters: obj({ action: str('Action.', { enum: ['start', 'extend'] }), minutes: num('Length or extension in minutes (extend max 30).') }, ['action', 'minutes']),
      run: async ({ action, minutes }) => {
        const { rooms } = ctx();
        if (!rooms.currentRoom) throw new Error('You are not in a room.');
        if (action === 'start') await rooms.startRoomTimer(clamp(Math.round(minutes * 60), 60, 8 * 3600), 'timer');
        else if (action === 'extend') await rooms.handleExtendTimer(clamp(Math.round(minutes), 1, 30) * 60 * 1000);
        else throw new Error('Unknown action.');
        return { ok: true };
      },
    },

    // ---- Look & ambience ----
    {
      name: 'set_theme',
      description: 'Switch the colour theme by name (list_options "themes").',
      parameters: obj({ name: str('Theme name.') }, ['name']),
      run: ({ name }) => setTheme(ctx(), name),
    },
    {
      name: 'set_weather_effect',
      description: 'Set the animated scene/weather layer (rain, snow, fireflies, aurora, ...). Optionally tune colour, opacity (0-1) and speed (0.1-3).',
      parameters: obj({
        effect: str('Effect id, e.g. rain, rain-glass, winter, sakura, fireflies, aurora, none.'),
        color: str('Optional hex colour.'),
        opacity: num('Optional opacity 0-1.'),
        velocity: num('Optional speed 0.1-3.'),
      }, ['effect']),
      run: (args) => setWeather(ctx(), args),
    },
    {
      name: 'set_background',
      description: 'Set the background to an image, a video, or none.',
      parameters: obj({ type: str('Background kind.', { enum: ['image', 'video', 'none'] }), id: str('Image/video id or name (not needed for none).') }, ['type']),
      run: (args) => setBackground(ctx(), args),
    },
    {
      name: 'set_volume',
      description: 'Set ambient music and/or alarm volume in percent (0-100).',
      parameters: obj({ ambient_percent: num('Ambient/music volume 0-100.'), alarm_percent: num('Alarm volume 0-100.') }),
      run: ({ ambient_percent: ambient, alarm_percent: alarm }) => {
        const { settings } = ctx();
        if (ambient === undefined && alarm === undefined) throw new Error('Give ambient_percent and/or alarm_percent.');
        if (ambient !== undefined) settings.setAmbientVolume(clamp(ambient, 0, 100) / 100);
        if (alarm !== undefined) settings.setAlarmVolume(clamp(alarm, 0, 100) / 100);
        return { ok: true };
      },
    },
    {
      name: 'apply_design',
      description: `${DESIGN_TOOL_DESCRIPTION} Use for fonts, density, button shape, glass/blur, layout, colours and UI text labels.`,
      parameters: DESIGN_JSON_SCHEMA,
      run: (patch) => {
        const result = ctx().design.applyDesign(patch);
        return { ok: result.ok, errors: result.errors };
      },
    },
    {
      name: 'design_preset',
      description: 'Apply a design preset (calm, glass, minimal, bold, editorial, compact) or reset the design to default.',
      parameters: obj({ preset: str('Preset id or "reset".', { enum: [...Object.keys(DESIGN_PRESETS), 'reset'] }) }, ['preset']),
      run: ({ preset }) => {
        const { design } = ctx();
        const result = preset === 'reset' ? design.resetDesign() : design.applyPreset(preset);
        return { ok: result?.ok !== false, errors: result?.errors };
      },
    },
    {
      name: 'set_display',
      description: 'Display preferences: timer visualization, clean (distraction-free) mode, interface opacity and corner radius.',
      parameters: obj({
        timer_visualization: str('Timer style.', { enum: TIMER_VISUALIZATIONS }),
        clean_mode: bool('Hide everything except the timer.'),
        opacity_percent: num('Interface opacity 10-100.'),
        corner_radius_px: num('Card corner radius 0-32 px.'),
      }),
      run: (args) => {
        const { persistence, settings } = ctx();
        const changed = [];
        if (args.timer_visualization) {
          if (!TIMER_VISUALIZATIONS.includes(args.timer_visualization)) throw new Error('Unknown timer visualization.');
          persistence.setTimerVisualization(args.timer_visualization);
          changed.push('timer_visualization');
        }
        if (typeof args.clean_mode === 'boolean' && Boolean(persistence.cleanMode) !== args.clean_mode) {
          persistence.toggleCleanMode();
          changed.push('clean_mode');
        }
        if (args.opacity_percent !== undefined) { settings.setThemeOpacity(clamp(args.opacity_percent, 10, 100) / 100); changed.push('opacity'); }
        if (args.corner_radius_px !== undefined) { settings.setCustomBorderRadius(clamp(Math.round(args.corner_radius_px), 0, 32)); changed.push('corner_radius'); }
        if (!changed.length) throw new Error('Nothing to change.');
        return { ok: true, changed };
      },
    },
    {
      name: 'configure_break_reminders',
      description: 'Turn break reminders on/off, pause them while a timer runs, and adjust individual reminders (ids from list_options "break_reminders").',
      parameters: obj({
        enabled: bool('Master switch.'),
        pause_during_timer: bool('Hold reminders while a timer is running.'),
        reminders: { type: 'array', items: obj({ id: str('Reminder id.'), active: bool('Reminder on/off.'), interval_min: num('Interval in minutes (5-240).') }, ['id']) },
      }),
      run: ({ enabled, pause_during_timer: pauseDuringTimer, reminders = [] }) => {
        const { breakReminders } = ctx();
        const current = breakReminders.breakReminderSettings || {};
        const patch = {};
        if (typeof enabled === 'boolean') patch.enabled = enabled;
        if (typeof pauseDuringTimer === 'boolean') patch.suppressDuringTimer = pauseDuringTimer;
        if (reminders.length) {
          const known = new Set((current.reminders || []).map((item) => item.id));
          const unknown = reminders.filter((item) => !known.has(item.id)).map((item) => item.id);
          if (unknown.length) throw new Error(`Unknown reminder ids: ${unknown.join(', ')}.`);
          patch.reminders = current.reminders.map((item) => {
            const change = reminders.find((r) => r.id === item.id);
            if (!change) return item;
            return {
              ...item,
              ...(typeof change.active === 'boolean' ? { active: change.active } : {}),
              ...(change.interval_min !== undefined ? { intervalMin: clamp(Math.round(change.interval_min), 5, 240) } : {}),
            };
          });
        }
        if (!Object.keys(patch).length) throw new Error('Nothing to change.');
        breakReminders.updateBreakReminderSettings(patch);
        return { ok: true };
      },
    },
    {
      name: 'apply_ambience_preset',
      description: 'Apply a saved ambience preset (theme, design, weather, background and sound bundle) by name.',
      parameters: obj({ name: str('Preset name.') }, ['name']),
      run: async ({ name }) => {
        const preset = findAmbiencePreset(name);
        if (!preset) throw new Error(`No ambience preset "${name}". Use list_options "ambience_presets".`);
        const applied = await applyAmbiencePreset(ctx(), preset);
        return { ok: true, applied };
      },
    },
  ];

  const createTools = [
    {
      name: 'create_theme',
      description: 'Create (or update) a custom colour theme and optionally switch to it. Ensure strong contrast between text and bg/card.',
      parameters: obj({
        name: str('Theme name.'),
        bg: str('Page background hex colour.'),
        card: str('Card/surface hex colour.'),
        accent: str('Accent hex colour.'),
        text: str('Text hex colour.'),
        apply: bool('Switch to the theme now (default true).'),
      }, ['name', 'bg', 'card', 'accent', 'text']),
      run: (args) => {
        const { settings } = ctx();
        const theme = settings.addCustomTheme({
          name: String(args.name).slice(0, 30),
          bg: requireHex(args.bg, 'bg'),
          card: requireHex(args.card, 'card'),
          accent: requireHex(args.accent, 'accent'),
          text: requireHex(args.text, 'text'),
        });
        if (args.apply !== false) settings.setTheme(theme);
        toast(`Theme "${theme.name}" created`);
        return { ok: true, theme: theme.name, applied: args.apply !== false };
      },
    },
    {
      name: 'create_scene',
      description: 'Create a custom immersive scene that timers and routine steps can use. bg may be a hex colour or a CSS linear/radial gradient.',
      parameters: obj({
        name: str('Scene name.'),
        emoji: str('One emoji.'),
        bg: str('Background, e.g. "linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)".'),
        card: str('Optional card colour, e.g. "rgba(32, 58, 67, 0.3)".'),
        accent: str('Accent hex colour.'),
        description: str('Short description.'),
      }, ['name', 'bg', 'accent']),
      run: (args) => {
        const scene = saveCustomScene(args);
        toast(`Scene "${scene.name}" created`);
        return { ok: true, scene: scene.key };
      },
    },
    {
      name: 'create_routine',
      description: 'Save a reusable multi-step routine (workout, study plan, pomodoro set) to the Routines tab, optionally starting it.',
      parameters: obj({
        name: str('Routine name.'),
        description: str('Short description.'),
        category: str('Category, e.g. focus, cardio, strength, mindfulness.'),
        steps: { type: 'array', items: stepSchema },
        start: bool('Start it right away.'),
      }, ['name', 'steps']),
      run: ({ name, description, category, steps, start }) => {
        const exercises = normalizeSteps(steps);
        const saved = saveCustomTimer({
          name: String(name).slice(0, 60),
          description: String(description || '').slice(0, 200),
          category: category || 'custom',
          templateType: 'routine',
          duration: getTotalDurationSec(exercises, 'sec'),
          exercises,
          metadata: { createdBy: 'assistant' },
        });
        window.dispatchEvent(new Event('timers-updated'));
        if (start) ctx().timer.startRoutine(saved);
        toast(`Routine "${saved.name}" saved`);
        return { ok: true, id: saved.id, started: Boolean(start) };
      },
    },
    {
      name: 'save_ambience_preset',
      description: 'Save an ambience preset (a named mood). Omitted fields are captured from the current state.',
      parameters: obj({
        name: str('Preset name, e.g. "Rainy library".'),
        theme: str('Theme name.'),
        design_preset: str('Design preset id.', { enum: Object.keys(DESIGN_PRESETS) }),
        weather_effect: str('Weather effect id.'),
        background_image: str('Background image id or name.'),
        background_video: str('Background video id or name.'),
        ambient_sound: str('Ambient sound name.'),
        ambient_volume_percent: num('Ambient volume 0-100.'),
      }, ['name']),
      run: (args) => {
        const c = ctx();
        const state = getAppStateSnapshot(c);
        const preset = saveAmbiencePreset({
          name: args.name,
          theme: args.theme || state.look.theme,
          designPreset: args.design_preset || undefined,
          weatherEffect: args.weather_effect || state.look.weatherEffect,
          weather: c.settings.weatherConfig?.[args.weather_effect || state.look.weatherEffect],
          backgroundImage: args.background_image || state.look.backgroundImage,
          backgroundVideo: args.background_video || state.look.backgroundVideo,
          ambientSound: args.ambient_sound || (state.sound.ambient !== 'None' ? state.sound.ambient : undefined),
          ambientVolume: args.ambient_volume_percent !== undefined ? clamp(args.ambient_volume_percent, 0, 100) / 100 : c.settings.ambientVolume,
        });
        toast(`Ambience "${preset.name}" saved`);
        return { ok: true, preset };
      },
    },
    {
      name: 'delete_custom_item',
      description: 'Delete something the user (or assistant) created: a custom theme, scene, routine or ambience preset. Only when the user asks.',
      parameters: obj({ kind: str('Kind.', { enum: ['theme', 'scene', 'routine', 'ambience_preset'] }), name: str('Name or id.') }, ['kind', 'name']),
      run: ({ kind, name }) => {
        const c = ctx();
        let removed = false;
        if (kind === 'theme') {
          const theme = c.settings.themes.find((item) => item.isDefault === false && norm(item.name) === norm(name));
          if (theme) { c.settings.deleteTheme(theme); removed = true; }
        } else if (kind === 'scene') {
          removed = deleteCustomScene(name);
        } else if (kind === 'routine') {
          const routine = findByName(getCustomTimers(), name);
          if (routine) { removed = deleteCustomTimer(routine.id); window.dispatchEvent(new Event('timers-updated')); }
        } else if (kind === 'ambience_preset') {
          removed = deleteAmbiencePreset(name);
        }
        if (!removed) throw new Error(`No custom ${kind} named "${name}".`);
        return { ok: true };
      },
    },
  ];

  return getCtx().assistant?.allowCreate === false ? tools : [...tools, ...createTools];
}

export const _internals = { normalizeSteps, resolveScene, findByName, listRoutines, getCustomScenes };

// Shared helpers for the other assistant tool modules.
export const toolHelpers = { str, num, bool, obj, clamp, norm, toast, findByName, requireHex, normalizeSteps, stepSchema, compositeItemSchema, composeSteps, resolveScene, listRoutines, setBackground };
