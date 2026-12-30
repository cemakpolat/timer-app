import { COLOR_OPTIONS } from '../../utils/constants';
import { SLIDE_TRANSITION_OPTIONS } from '../../utils/slideTransitions';
import { getTotalDurationSec } from '../../utils/duration';
import { getCustomTimers, saveCustomTimer } from '../../services/timerService';
import { WORKOUT_CATEGORIES, WORKOUT_DIFFICULTIES } from '../../services/workoutTemplates';
import RealtimeServiceFactory from '../../services/RealtimeServiceFactory';
import { previewRemoteMediaSource } from '../../services/remoteMediaLibraryService';
import { toolHelpers } from './appTools';
import { generateImage, getImageGenerationConfig, IMAGE_SIZES } from './imageGeneration';

const { str, num, bool, obj, clamp, norm, toast, findByName, requireHex, normalizeSteps, stepSchema, compositeItemSchema, composeSteps, resolveScene, listRoutines } = toolHelpers;

export const ALARM_SOUNDS = ['bell', 'chime', 'silent'];
const CLOCK_STYLES = ['analog', 'digital'];
const DEFAULT_CLOCKS = [
  { city: 'New York', tz: 'America/New_York' },
  { city: 'London', tz: 'Europe/London' },
  { city: 'Tokyo', tz: 'Asia/Tokyo' },
];
const MAX_TIMER_CARDS = 200;

const tick = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));
const readJson = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
};

// ---- Timer cards (the saved timers in the Timer tab) ----

const cardSeconds = (card) => (card.isSequence
  ? getTotalDurationSec(card.steps || [], 'sec')
  : Number(card.duration) * (card.unit === 'sec' ? 1 : 60));

const describeCard = (card, index) => ({
  index,
  name: card.name,
  group: card.group || 'Custom',
  color: card.color,
  scene: card.scene || 'none',
  kind: card.isSequence ? 'sequence' : 'timer',
  seconds: Math.round(cardSeconds(card)),
  ...(card.isSequence ? { steps: (card.steps || []).length } : {}),
});

const findCard = (saved, query) => {
  if (typeof query === 'number' || /^\d+$/.test(String(query))) {
    const card = saved[Number(query)];
    if (card) return card;
  }
  const card = findByName(saved, query, (item) => item.name, (item) => item.name);
  if (!card) throw new Error(`No timer card "${query}". Use list_timer_cards.`);
  return card;
};

const durationFields = (minutes, seconds) => {
  const total = Math.round(Number(minutes || 0) * 60 + Number(seconds || 0));
  if (!Number.isFinite(total) || total < 1 || total > 24 * 3600) throw new Error('Duration must be between 1 second and 24 hours.');
  return total % 60 === 0
    ? { duration: total / 60, unit: 'min', min: total / 60 }
    : { duration: total, unit: 'sec', min: Math.ceil(total / 60) };
};

const cardColor = (color, fallback) => {
  if (color === undefined) return fallback;
  return requireHex(color, 'color');
};

// ---- World clocks ----

const validTimeZone = (tz) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format();
    return true;
  } catch {
    return false;
  }
};

const timeIn = (tz) => new Intl.DateTimeFormat('en-GB', {
  timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit',
}).format(new Date());

const findClock = (clocks, query) => clocks.find((clock) => norm(clock.city) === norm(query) || norm(clock.tz) === norm(query))
  || clocks.find((clock) => norm(clock.city).includes(norm(query)));

// ---- Media ----

const MEDIA_KINDS = {
  image: {
    list: (c) => c.media.background.images.customBackgroundImages || [],
    rename: (c, item, name) => c.media.background.images.renameBackgroundImage(item.id, name),
    remove: (c, item) => c.media.background.images.deleteBackgroundImage(item.id),
  },
  video: {
    list: (c) => c.media.background.videos.customBackgroundVideos || [],
    rename: null,
    remove: (c, item) => c.media.background.videos.deleteBackgroundVideo(item.id),
  },
  music: {
    list: (c) => c.settings.customMusicFiles || [],
    rename: (c, item, name) => c.settings.renameCustomMusic(item.id, name),
    remove: (c, item) => c.settings.deleteCustomMusic(item.id),
  },
};

const currentUserId = () => RealtimeServiceFactory.getServiceSafe?.()?.currentUserId;

/**
 * Tools for the rest of the app: timer cards, colours, progress, world clocks, slideshows, room
 * admin, sharing, preferences and uploaded media. Same context as buildAppTools plus `sharing`.
 */
export function buildFeatureTools(getCtx) {
  const ctx = () => getCtx();
  const allowCreate = getCtx().assistant?.allowCreate !== false;

  const tools = [
    // ---- Timer cards ----
    {
      name: 'list_timer_cards',
      description: 'List the saved timer cards in the Timer tab (name, group, colour, length, scene). Cards can be addressed by name or index.',
      parameters: obj(),
      run: () => {
        const { saved = [] } = ctx().persistence;
        return { cards: saved.map(describeCard), groups: [...new Set(saved.map((card) => card.group || 'Custom'))] };
      },
    },
    {
      name: 'create_timer_card',
      description: 'Add a timer card to the Timer tab. Give minutes/seconds for a single timer, or steps for a multi-step sequence card.',
      parameters: obj({
        name: str('Card name.'),
        minutes: num('Length in minutes.'),
        seconds: num('Extra seconds.'),
        steps: { type: 'array', items: stepSchema, description: 'Steps for a sequence card (instead of minutes).' },
        color: str(`Hex colour, e.g. ${COLOR_OPTIONS.slice(0, 4).join(', ')}.`),
        group: str('Group name (default "Custom").'),
        scene: str('Optional scene id or name shown while it runs.'),
      }, ['name']),
      run: (args) => {
        const { persistence } = ctx();
        if ((persistence.saved || []).length >= MAX_TIMER_CARDS) throw new Error('Too many timer cards; delete some first.');
        const name = String(args.name || '').trim().slice(0, 60);
        if (!name) throw new Error('name is required.');
        let card;
        if (Array.isArray(args.steps) && args.steps.length) {
          const steps = normalizeSteps(args.steps);
          const minutes = Math.ceil(getTotalDurationSec(steps, 'sec') / 60);
          card = {
            name, duration: minutes, unit: 'min', min: minutes, isSequence: true, steps, exercises: steps,
            color: cardColor(args.color, steps[0].color), group: String(args.group || 'Sequences').slice(0, 40),
          };
        } else {
          card = {
            name, ...durationFields(args.minutes, args.seconds),
            color: cardColor(args.color, COLOR_OPTIONS[0]), group: String(args.group || 'Custom').slice(0, 40),
            scene: resolveScene(args.scene),
          };
        }
        persistence.setSaved((previous) => [card, ...previous]);
        toast(`Timer "${name}" added`);
        return { ok: true, card: describeCard(card, 0) };
      },
    },
    {
      name: 'update_timer_card',
      description: 'Change a timer card: rename, length, colour, group or scene.',
      parameters: obj({
        card: str('Card name or index.'),
        name: str('New name.'),
        minutes: num('New length in minutes.'),
        seconds: num('New extra seconds.'),
        color: str('New hex colour.'),
        group: str('New group.'),
        scene: str('New scene id or name ("none" to clear).'),
      }, ['card']),
      run: (args) => {
        const { persistence } = ctx();
        const card = findCard(persistence.saved || [], args.card);
        const next = { ...card };
        if (args.name !== undefined) next.name = String(args.name).trim().slice(0, 60) || card.name;
        if (args.minutes !== undefined || args.seconds !== undefined) {
          if (card.isSequence) throw new Error('Sequence cards take their length from their steps.');
          Object.assign(next, durationFields(args.minutes, args.seconds));
        }
        if (args.color !== undefined) next.color = cardColor(args.color, card.color);
        if (args.group !== undefined) next.group = String(args.group).trim().slice(0, 40) || 'Custom';
        if (args.scene !== undefined) next.scene = resolveScene(args.scene);
        persistence.setSaved((previous) => previous.map((item) => (item === card ? next : item)));
        return { ok: true, card: describeCard(next, (persistence.saved || []).indexOf(card)) };
      },
    },
    {
      name: 'delete_timer_card',
      description: 'Delete a timer card. Only when the user asks.',
      parameters: obj({ card: str('Card name or index.') }, ['card']),
      run: ({ card: query }) => {
        const { persistence } = ctx();
        const card = findCard(persistence.saved || [], query);
        persistence.setSaved((previous) => previous.filter((item) => item !== card));
        return { ok: true, deleted: card.name };
      },
    },
    {
      name: 'start_timer_card',
      description: 'Start a saved timer card.',
      parameters: obj({ card: str('Card name or index.') }, ['card']),
      run: ({ card: query }) => {
        const c = ctx();
        const card = findCard(c.persistence.saved || [], query);
        c.navigation.setActiveMainTab('timer');
        c.timer.startSavedTimer(card);
        return { ok: true, started: card.name };
      },
    },
    {
      name: 'timer_card_group',
      description: 'Rename a group of timer cards, recolour all its cards, or delete the whole group.',
      parameters: obj({
        group: str('Group name.'),
        action: str('Action.', { enum: ['rename', 'recolor', 'delete'] }),
        new_name: str('New group name (rename).'),
        color: str('Hex colour (recolor).'),
      }, ['group', 'action']),
      run: ({ group, action, new_name: newName, color }) => {
        const { persistence } = ctx();
        const saved = persistence.saved || [];
        const groupName = saved.map((card) => card.group || 'Custom').find((name) => norm(name) === norm(group));
        if (!groupName) throw new Error(`No group "${group}". Use list_timer_cards.`);
        const inGroup = (card) => (card.group || 'Custom') === groupName;
        if (action === 'rename') {
          const name = String(newName || '').trim().slice(0, 40);
          if (!name) throw new Error('new_name is required.');
          persistence.setSaved((previous) => previous.map((card) => (inGroup(card) ? { ...card, group: name } : card)));
        } else if (action === 'recolor') {
          const hex = requireHex(color, 'color');
          persistence.setSaved((previous) => previous.map((card) => (inGroup(card) ? { ...card, color: hex } : card)));
        } else if (action === 'delete') {
          persistence.setSaved((previous) => previous.filter((card) => !inGroup(card)));
        } else throw new Error('Unknown action.');
        return { ok: true, group: groupName, action, cards: saved.filter(inGroup).length };
      },
    },
    {
      name: 'create_composite',
      description: 'Save a composite (multi-step sequence) like the Timer → Composite builder: combine new steps and existing timer cards (blocks), optionally repeated. It appears as a timer card and in Routines, can be used for rooms (create_room routine), and can start right away.',
      parameters: obj({
        name: str('Composite name.'),
        items: { type: 'array', items: compositeItemSchema, description: 'Ordered items: new steps and/or timer card blocks.' },
        rounds: num('Repeat all items N times (default 1).'),
        session_type: str('Session type.', { enum: ['routine', 'timer', 'meeting', 'focus'] }),
        category: str('Category.', { enum: Object.keys(WORKOUT_CATEGORIES) }),
        difficulty: str('Difficulty.', { enum: Object.keys(WORKOUT_DIFFICULTIES) }),
        emoji: str('One emoji.'),
        description: str('Short description.'),
        tags: { type: 'array', items: { type: 'string' } },
        group: str('Timer card group (default "Sequences").'),
        room_compatible: bool('Mark as suitable for focus rooms.'),
        recommended_participants: num('Recommended participants for rooms.'),
        start: bool('Start it right away.'),
      }, ['name', 'items']),
      run: (args) => {
        const c = ctx();
        const name = String(args.name || '').trim().slice(0, 60);
        if (!name) throw new Error('name is required.');
        const steps = composeSteps(args.items, c.persistence.saved || [], args.rounds);
        const totalSeconds = getTotalDurationSec(steps, 'sec');
        const minutes = Math.ceil(totalSeconds / 60);
        const roomCompatible = Boolean(args.room_compatible);
        const recommended = args.recommended_participants ? clamp(Math.round(args.recommended_participants), 2, 50) : null;
        const composite = {
          name, duration: minutes, unit: 'min', min: minutes, color: steps[0].color,
          group: String(args.group || 'Sequences').slice(0, 40), isSequence: true, steps, exercises: steps,
          templateType: ['routine', 'timer', 'meeting', 'focus'].includes(args.session_type) ? args.session_type : 'routine',
          category: WORKOUT_CATEGORIES[args.category] ? args.category : 'mixed',
          difficulty: WORKOUT_DIFFICULTIES[args.difficulty] ? args.difficulty : 'intermediate',
          emoji: String(args.emoji || '⭐').slice(0, 4),
          description: String(args.description || '').slice(0, 200),
          tags: (args.tags || []).map((tag) => String(tag).trim().slice(0, 30)).filter(Boolean).slice(0, 10),
          isRoomCompatible: roomCompatible, recommendedParticipants: recommended, totalSeconds,
          exerciseCount: steps.filter((step) => step.type === 'work').length, createdAt: Date.now(),
          metadata: { source: 'custom', isCustom: true, createdBy: 'assistant', isRoomCompatible: roomCompatible, recommendedParticipants: recommended },
        };
        const saved = saveCustomTimer(composite);
        c.persistence.setSaved((previous) => [{ ...composite, id: saved?.id }, ...previous]);
        window.dispatchEvent(new CustomEvent('timers-updated'));
        if (args.start) c.timer.startRoutine(saved || composite);
        toast(`Composite "${name}" saved`);
        return { ok: true, id: saved?.id, steps: steps.length, minutes, started: Boolean(args.start) };
      },
    },
    {
      name: 'open_in_builder',
      description: 'Load steps into the sequence builder (Timer → Composite) so the user can review and edit them before starting or saving.',
      parameters: obj({ name: str('Sequence name.'), steps: { type: 'array', items: stepSchema } }, ['steps']),
      run: ({ name, steps }) => {
        const c = ctx();
        const sequence = normalizeSteps(steps).map((step) => ({ ...step, accent: step.accent || step.color }));
        c.timer.setSequence(sequence);
        c.timer.setSeqName(String(name || 'New sequence').slice(0, 60));
        c.navigation.setActiveMainTab('timer');
        c.navigation.setActiveFeatureTab('composite');
        return { ok: true, steps: sequence.length };
      },
    },

    // ---- Colours ----
    {
      name: 'set_colors',
      description: 'Recolour the current look without creating a theme: page background, card/panel colour, accent, text and status colours. reset=true restores the theme colours.',
      parameters: obj({
        bg: str('Page background hex.'),
        card: str('Card/panel (surface) hex.'),
        accent: str('Accent hex.'),
        text: str('Text hex.'),
        success: str('Success hex.'),
        warning: str('Warning hex.'),
        danger: str('Danger hex.'),
        reset: bool('Clear all colour overrides.'),
      }),
      run: (args) => {
        const { design } = ctx();
        const keys = ['bg', 'surface', 'accent', 'text', 'success', 'warning', 'danger'];
        let colors;
        if (args.reset) {
          colors = Object.fromEntries(keys.map((key) => [key, null]));
        } else {
          colors = {};
          const input = { ...args, surface: args.card };
          keys.forEach((key) => { if (input[key] !== undefined) colors[key] = requireHex(input[key], key === 'surface' ? 'card' : key); });
          if (!Object.keys(colors).length) throw new Error('Give at least one colour or reset=true.');
        }
        const result = design.applyDesign({ colors });
        return { ok: result.ok !== false, errors: result.errors, colors };
      },
    },

    // ---- Progress ----
    {
      name: 'get_progress',
      description: 'Read focus statistics: streak, completed sessions, recent history, achievements (unlocked and remaining), daily challenge, monthly stats, smart suggestions and time capsules.',
      parameters: obj(),
      run: () => {
        const { persistence, progress } = ctx();
        const unlocked = new Set(persistence.achievements || []);
        const capsules = persistence.timeCapsules || [];
        return {
          streakDays: persistence.currentStreak,
          totalCompletions: persistence.totalCompletions,
          firstTimerDate: persistence.firstTimerDate,
          recentHistory: (persistence.history || []).slice(0, 10).map((entry) => ({
            name: entry.name, type: entry.type, duration: entry.duration, completedAt: entry.completedAt,
          })),
          achievements: (progress.achievementDefinitions || []).map((item) => ({
            name: item.name, description: item.description, unlocked: unlocked.has(item.id),
          })),
          dailyChallenge: persistence.dailyChallenge,
          monthlyStats: persistence.monthlyStats,
          suggestions: progress.getSmartSuggestions?.() || [],
          // Capsule messages stay sealed until their open date.
          timeCapsules: capsules.map((capsule) => ({
            opensAt: new Date(capsule.openAt).toISOString(),
            opened: Boolean(capsule.opened),
            ...(capsule.opened || capsule.openAt <= Date.now() ? { message: capsule.message } : {}),
          })),
        };
      },
    },
    {
      name: 'create_time_capsule',
      description: 'Write a time capsule: a note to the future self that opens in 30 days.',
      parameters: obj({ message: str('The message.') }, ['message']),
      run: ({ message }) => {
        const text = String(message || '').trim().slice(0, 1000);
        if (!text) throw new Error('message is required.');
        if (!ctx().progress.createTimeCapsule(text)) throw new Error('Could not create the time capsule.');
        return { ok: true };
      },
    },

    // ---- World clocks ----
    {
      name: 'world_clocks',
      description: 'Manage the world clocks: list them with current times, add or remove a city, switch analog/digital style, open the clocks view, or get the time in any IANA time zone.',
      parameters: obj({
        action: str('Action.', { enum: ['list', 'add', 'remove', 'set_style', 'open', 'time'] }),
        city: str('City label, e.g. "Berlin".'),
        timezone: str('IANA time zone, e.g. "Europe/Berlin" (add/time).'),
        style: str('Clock style.', { enum: CLOCK_STYLES }),
      }, ['action']),
      run: async ({ action, city, timezone, style }) => {
        const { settings } = ctx();
        const clocks = readJson('worldClocks', DEFAULT_CLOCKS);
        const save = async (next) => {
          localStorage.setItem('worldClocks', JSON.stringify(next));
          // The clocks view reads storage when it mounts; reopen it so it shows the change.
          if (settings.showWorldClocks) {
            settings.setShowWorldClocks(false);
            await tick();
            settings.setShowWorldClocks(true);
          }
        };
        const listed = () => readJson('worldClocks', DEFAULT_CLOCKS).map((clock) => ({ city: clock.city, timezone: clock.tz, time: timeIn(clock.tz) }));
        if (action === 'list') return { style: localStorage.getItem('worldClockType') || 'analog', clocks: listed() };
        if (action === 'time') {
          const tz = timezone || findClock(clocks, city)?.tz;
          if (!tz || !validTimeZone(tz)) throw new Error('Give a valid IANA timezone, e.g. "Asia/Kolkata".');
          return { timezone: tz, time: timeIn(tz) };
        }
        if (action === 'add') {
          if (!timezone || !validTimeZone(timezone)) throw new Error('Give a valid IANA timezone, e.g. "Europe/Berlin".');
          const label = String(city || timezone.split('/').pop().replace(/_/g, ' ')).trim().slice(0, 40);
          if (clocks.some((clock) => norm(clock.city) === norm(label) || clock.tz === timezone)) return { ok: true, alreadyShown: true, clocks: listed() };
          if (clocks.length >= 12) throw new Error('At most 12 clocks.');
          await save([...clocks, { city: label, tz: timezone }]);
          return { ok: true, clocks: listed() };
        }
        if (action === 'remove') {
          const clock = findClock(clocks, city || timezone);
          if (!clock) throw new Error(`No clock "${city || timezone}".`);
          await save(clocks.filter((item) => item !== clock));
          return { ok: true, clocks: listed() };
        }
        if (action === 'set_style') {
          if (!CLOCK_STYLES.includes(style)) throw new Error('style must be analog or digital.');
          localStorage.setItem('worldClockType', style);
          await save(clocks);
          return { ok: true, style };
        }
        if (action === 'open') {
          settings.setShowWorldClocks(true);
          return { ok: true };
        }
        throw new Error('Unknown action.');
      },
    },

    // ---- Slideshows ----
    {
      name: 'slideshow',
      description: 'Background slideshows: list, create (from background image/video ids or names), activate, stop, update interval/transition/name, add or remove images and videos, or delete.',
      parameters: obj({
        action: str('Action.', { enum: ['list', 'create', 'activate', 'stop', 'update', 'add_items', 'remove_items', 'delete'] }),
        name: str('Slideshow name (or id).'),
        new_name: str('New name (update).'),
        images: { type: 'array', items: { type: 'string' }, description: 'Background image ids or names (create, add_items, remove_items).' },
        videos: { type: 'array', items: { type: 'string' }, description: 'Background video ids or names (create, add_items, remove_items).' },
        interval_seconds: num('Seconds per image (1-60).'),
        transition: str('Transition effect.', { enum: SLIDE_TRANSITION_OPTIONS.map((option) => option.value) }),
        activate: bool('Start it right away (create).'),
      }, ['action']),
      run: async (args) => {
        const { images, videos, slides } = ctx().media.background;
        const find = () => {
          const set = findByName(slides.slideSets || [], args.name);
          if (!set) throw new Error(`No slideshow "${args.name}". Use action "list".`);
          return set;
        };
        const tune = (id) => {
          if (args.interval_seconds !== undefined) slides.setSlideInterval(id, clamp(Math.round(args.interval_seconds), 1, 60));
          if (args.transition) slides.setSlideTransition(id, args.transition);
        };
        const resolveMedia = () => {
          const imageItems = (args.images || []).map((query) => findByName(images.getAllBackgroundImages(), query) || query);
          const videoItems = (args.videos || []).map((query) => findByName(videos.getAllBackgroundVideos(), query) || query);
          const missing = [...imageItems, ...videoItems].filter((item) => typeof item === 'string');
          if (missing.length) throw new Error(`Unknown media: ${missing.join(', ')}. Use list_options "background_images" / "background_videos".`);
          if (!imageItems.length && !videoItems.length) throw new Error('Give at least one image or video.');
          return { imageItems, videoItems };
        };
        const startShow = (id) => {
          images.setSelectedBackgroundId('None');
          videos.setSelectedVideoId('None');
          slides.setActiveSlideSetId(id);
        };
        switch (args.action) {
          case 'list':
            return {
              active: slides.activeSlideSetId || null,
              slideshows: (slides.slideSets || []).map((set) => ({ id: set.id, name: set.name, items: (set.mediaItems || []).length, intervalSec: set.intervalSec, transition: set.transition })),
            };
          case 'create': {
            const name = String(args.name || '').trim().slice(0, 50);
            if (!name) throw new Error('name is required.');
            const { imageItems, videoItems } = resolveMedia();
            const id = slides.createSlideSet(name);
            imageItems.forEach((image) => slides.addImageToSet(id, image.id));
            videoItems.forEach((video) => slides.addVideoToSet(id, video.id));
            tune(id);
            if (args.activate !== false) { await tick(); startShow(id); }
            return { ok: true, id, items: imageItems.length + videoItems.length, active: args.activate !== false };
          }
          case 'activate': { const set = find(); tune(set.id); startShow(set.id); return { ok: true, active: set.name }; }
          case 'stop': slides.setActiveSlideSetId(null); return { ok: true };
          case 'update': {
            const set = find();
            tune(set.id);
            if (args.new_name) slides.renameSlideSet(set.id, String(args.new_name).slice(0, 50));
            return { ok: true };
          }
          case 'add_items': {
            const set = find();
            const { imageItems, videoItems } = resolveMedia();
            imageItems.forEach((image) => slides.addImageToSet(set.id, image.id));
            videoItems.forEach((video) => slides.addVideoToSet(set.id, video.id));
            return { ok: true, added: imageItems.length + videoItems.length };
          }
          case 'remove_items': {
            const set = find();
            const { imageItems, videoItems } = resolveMedia();
            const drop = [...imageItems.map((image) => `image:${image.id}`), ...videoItems.map((video) => `video:${video.id}`)];
            const matches = (set.mediaItems || []).filter((item) => drop.includes(`${item.type}:${item.assetId}`));
            matches.forEach((item) => slides.removeMediaItemFromSet(set.id, item.id));
            return { ok: true, removed: matches.length };
          }
          case 'delete': { const set = find(); slides.deleteSlideSet(set.id); return { ok: true, deleted: set.name }; }
          default: throw new Error('Unknown action.');
        }
      },
    },

    // ---- Rooms ----
    {
      name: 'get_room_messages',
      description: 'Read the latest chat messages in the current focus room.',
      parameters: obj({ limit: num('How many recent messages (1-50, default 20).') }),
      run: ({ limit = 20 }) => {
        const { rooms } = ctx();
        if (!rooms.currentRoom) throw new Error('You are not in a room.');
        const me = currentUserId();
        const messages = Array.isArray(rooms.messages) ? rooms.messages : Object.values(rooms.messages || {});
        return {
          room: rooms.currentRoom.name,
          messages: messages
            .slice()
            .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
            .slice(-clamp(Math.round(limit), 1, 50))
            .map((message) => ({ fromMe: message.userId === me, text: message.text, at: message.timestamp ? new Date(message.timestamp).toISOString() : undefined })),
        };
      },
    },
    {
      name: 'room_settings',
      description: 'Rename the current focus room and/or set how many minutes an empty room stays before it is removed (0 = never). Room owner only.',
      parameters: obj({ name: str('New room name.'), empty_room_removal_minutes: num('Minutes, 0 to disable.') }),
      run: async ({ name, empty_room_removal_minutes: minutes }) => {
        const { rooms } = ctx();
        const room = rooms.currentRoom;
        if (!room) throw new Error('You are not in a room.');
        if (room.createdBy && room.createdBy !== currentUserId()) throw new Error('Only the room owner can change settings.');
        const payload = { name: String(name ?? room.name).trim().slice(0, 50) };
        if (!payload.name) throw new Error('Room name cannot be empty.');
        if (minutes !== undefined) payload.emptyRoomRemovalDelaySec = Number(minutes) > 0 ? clamp(Math.round(minutes), 1, 24 * 60) * 60 : null;
        await rooms.handleSaveRoomSettings(payload);
        return { ok: true };
      },
    },
    {
      name: 'share_room',
      description: 'Share a focus room (default: the current one): copy its invite link, download a calendar (.ics) file, or open it in Google Calendar.',
      parameters: obj({ action: str('Action.', { enum: ['copy_link', 'calendar_file', 'google_calendar'] }), room: str('Room id or name (default current).') }, ['action']),
      run: async ({ action, room: query }) => {
        const { rooms } = ctx();
        let room = rooms.currentRoom;
        if (query) {
          if (!rooms.rooms?.length) await rooms.fetchRooms();
          room = findByName(ctx().rooms.rooms || [], query) || (room && findByName([room], query));
        }
        if (!room) throw new Error(query ? `No room "${query}". Use list_rooms.` : 'Join a room or name one.');
        if (action === 'copy_link') rooms.handleShareRoomLink(room);
        else if (action === 'calendar_file') rooms.handleExportToICS(room);
        else if (action === 'google_calendar') rooms.handleExportToGoogleCalendar(room);
        else throw new Error('Unknown action.');
        return { ok: true, room: room.name };
      },
    },
    {
      name: 'delete_room',
      description: 'Permanently delete the current focus room (owner only). Only when the user explicitly asks.',
      parameters: obj({ confirm: bool('Must be true.') }, ['confirm']),
      run: async ({ confirm }) => {
        const { rooms } = ctx();
        const room = rooms.currentRoom;
        if (!confirm) throw new Error('Set confirm=true after the user confirms.');
        if (!room) throw new Error('You are not in a room.');
        if (room.createdBy && room.createdBy !== currentUserId()) throw new Error('Only the room owner can delete it.');
        await rooms.deleteRoom(room.id);
        await rooms.handleCloseRoom?.();
        await rooms.fetchRooms();
        return { ok: true, deleted: room.name };
      },
    },

    // ---- Sharing ----
    {
      name: 'share_timer',
      description: 'Create a share link (copied to the clipboard) for the current timer setup or for a group of timer cards.',
      parameters: obj({ what: str('What to share.', { enum: ['current_timer', 'timer_group'] }), group: str('Group name (timer_group).') }, ['what']),
      run: ({ what, group }) => {
        const { sharing, persistence } = ctx();
        if (what === 'current_timer') {
          sharing.shareCurrentTimer();
          return { ok: true };
        }
        const name = (persistence.saved || []).map((card) => card.group || 'Custom').find((item) => norm(item) === norm(group));
        if (!name) throw new Error(`No group "${group}". Use list_timer_cards.`);
        sharing.shareTimerGroup(name);
        return { ok: true, group: name };
      },
    },

    // ---- Preferences & data ----
    {
      name: 'set_preferences',
      description: 'Preferences: alarm sound, auto-repeat timers, background video loop fade and video audio, your display name in rooms, favourite weather effects.',
      parameters: obj({
        alarm_sound: str('Alarm sound.', { enum: ALARM_SOUNDS }),
        repeat: bool('Repeat timers automatically when they finish.'),
        video_loop_fade: bool('Fade background videos when they loop.'),
        video_audio: bool('Play the sound of background videos.'),
        display_name: str('Name shown to others in focus rooms.'),
        favorite_weather: str('Weather effect id to add to favourites.'),
        unfavorite_weather: str('Weather effect id to remove from favourites.'),
      }),
      run: (args) => {
        const { settings, persistence, media } = ctx();
        const changed = [];
        if (args.alarm_sound !== undefined) {
          if (!ALARM_SOUNDS.includes(args.alarm_sound)) throw new Error('Unknown alarm sound.');
          settings.setAlarmSoundType(args.alarm_sound); changed.push('alarm_sound');
        }
        if (typeof args.repeat === 'boolean') { persistence.setRepeatEnabled(args.repeat); changed.push('repeat'); }
        if (typeof args.video_loop_fade === 'boolean') { media.background.setVideoLoopFade(args.video_loop_fade); changed.push('video_loop_fade'); }
        if (typeof args.video_audio === 'boolean') { media.background.setVideoAudioEnabled(args.video_audio); changed.push('video_audio'); }
        if (args.display_name !== undefined) {
          const name = String(args.display_name).trim().slice(0, 30);
          if (!name) throw new Error('display_name cannot be empty.');
          localStorage.setItem('userDisplayName', name); changed.push('display_name');
        }
        const favorites = Array.isArray(settings.weatherEffectFavorites) ? settings.weatherEffectFavorites : [];
        if (args.favorite_weather && !favorites.includes(args.favorite_weather)) {
          settings.setWeatherEffectFavorites([...favorites, args.favorite_weather]); changed.push('favorite_weather');
        }
        if (args.unfavorite_weather) {
          settings.setWeatherEffectFavorites(favorites.filter((id) => id !== args.unfavorite_weather)); changed.push('unfavorite_weather');
        }
        if (!changed.length) throw new Error('Nothing to change.');
        return { ok: true, changed };
      },
    },
    {
      name: 'enable_notifications',
      description: 'Ask the browser for permission to show notifications (used for timer and break reminders).',
      parameters: obj(),
      run: async () => {
        const { breakReminders } = ctx();
        if (breakReminders.notificationsGranted) return { ok: true, granted: true };
        await breakReminders.requestNotificationPermission();
        const granted = typeof Notification !== 'undefined' && Notification.permission === 'granted';
        return { ok: granted, granted, ...(granted ? {} : { error: 'Permission was not granted (it may need a click in the browser prompt).' }) };
      },
    },
    {
      name: 'export_data',
      description: 'Download a backup file of timers, history, achievements and settings.',
      parameters: obj(),
      run: () => {
        ctx().persistence.exportData();
        return { ok: true };
      },
    },
    {
      name: 'media_sources',
      description: 'Online media libraries for background images, background videos or music: list connected sources, connect a new one (a JSON manifest URL or a GitHub repo; it is checked against the media policy first), refresh, or remove.',
      parameters: obj({
        kind: str('Media kind.', { enum: ['image', 'video', 'music'] }),
        action: str('Action.', { enum: ['list', 'connect', 'refresh', 'remove'] }),
        provider: str('Source type (connect).', { enum: ['manifest', 'github'] }),
        name: str('Source name (connect) or the source to remove.'),
        manifest_url: str('HTTPS manifest URL (manifest).'),
        allowed_hosts: { type: 'array', items: { type: 'string' }, description: 'Hostnames media files may come from (manifest).' },
        owner: str('GitHub owner (github).'),
        repo: str('GitHub repository (github).'),
        ref: str('Branch or tag (github, default main).'),
        path: str('Manifest path in the repo (github, default catalog/manifest.json).'),
      }, ['kind', 'action']),
      run: async (args) => {
        const { media } = ctx();
        const { images, videos } = media.background;
        const library = media.musicLibrary;
        const api = {
          image: { assetType: 'image', sources: () => images.remoteBackgroundImageSources, add: images.addRemoteBackgroundImageSource, remove: images.deleteRemoteBackgroundImageSource, refresh: images.refreshRemoteBackgroundImages },
          video: { assetType: 'video', sources: () => videos.remoteBackgroundVideoSources, add: videos.addRemoteBackgroundVideoSource, remove: videos.deleteRemoteBackgroundVideoSource, refresh: videos.refreshRemoteBackgroundVideos },
          music: { assetType: 'audio', sources: () => library.musicSources, add: library.addRemoteMusicSource, remove: library.deleteMusicSource, refresh: library.refreshMusicLibrary },
        }[args.kind];
        if (!api) throw new Error('Unknown kind.');
        const list = () => (api.sources() || []).filter((source) => (source.assetTypes || []).includes(api.assetType))
          .map((source) => ({ id: source.id, name: source.name, provider: source.provider }));
        if (args.action === 'list') return { sources: list() };
        if (args.action === 'refresh') { await api.refresh(); return { ok: true }; }
        if (args.action === 'remove') {
          const source = findByName(list(), args.name);
          if (!source) throw new Error(`No source "${args.name}".`);
          await api.remove(source.id);
          return { ok: true, removed: source.name };
        }
        if (args.action !== 'connect') throw new Error('Unknown action.');
        const input = args.provider === 'github'
          ? { provider: 'github', name: String(args.name || `${args.repo || 'GitHub'} ${args.kind}`).slice(0, 60), owner: String(args.owner || '').trim(), repo: String(args.repo || '').trim(), ref: String(args.ref || 'main').trim(), path: String(args.path || 'catalog/manifest.json').trim(), assetTypes: [api.assetType] }
          : { provider: 'generic-manifest', name: String(args.name || '').trim().slice(0, 60), manifestUrl: String(args.manifest_url || '').trim(), allowedHostnames: (args.allowed_hosts || []).map((host) => String(host).trim()).filter(Boolean), assetTypes: [api.assetType] };
        const preview = await previewRemoteMediaSource(input, api.assetType);
        if (preview.status !== 'ready' || !preview.approvedAssets.length) {
          throw new Error(`Source rejected: ${(preview.errors || []).join('; ') || 'no approved media found'}.`);
        }
        await api.add(input);
        toast(`Connected ${input.name || 'media source'}`);
        return { ok: true, approved: preview.approvedAssets.length, rejected: preview.rejectedAssets.length };
      },
    },
    {
      name: 'music_library',
      description: 'The music library playlist: list tracks available from connected sources, list the playlist, add or remove tracks, or move a track to a new position.',
      parameters: obj({
        action: str('Action.', { enum: ['list_available', 'list_playlist', 'add', 'remove', 'move'] }),
        track: str('Track name or id.'),
        position: num('New 1-based position (move).'),
      }, ['action']),
      run: ({ action, track, position }) => {
        const library = ctx().media.musicLibrary;
        const selections = library.musicSelections || [];
        if (action === 'list_available') {
          return { tracks: (library.availableMusicAssets || []).slice(0, 100).map((asset) => ({ id: asset.id, name: asset.name, inPlaylist: selections.some((item) => item.assetId === asset.id && item.sourceId === asset.sourceId) })) };
        }
        if (action === 'list_playlist') return { playlist: selections.map((item, index) => ({ position: index + 1, name: item.name })) };
        if (action === 'add') {
          const asset = findByName(library.availableMusicAssets || [], track);
          if (!asset) throw new Error(`No available track "${track}". Use action "list_available" (connect a source with media_sources first).`);
          library.addMusicSelection(asset);
          return { ok: true, added: asset.name };
        }
        const selection = findByName(selections.map((item) => ({ ...item, id: item.selectionId })), track);
        if (!selection) throw new Error(`"${track}" is not in the playlist.`);
        if (action === 'remove') { library.removeMusicSelection(selection.selectionId); return { ok: true, removed: selection.name }; }
        if (action === 'move') {
          const from = selections.findIndex((item) => item.selectionId === selection.selectionId);
          const to = clamp(Math.round(Number(position) || 1), 1, selections.length) - 1;
          library.reorderMusicSelection(from, to);
          return { ok: true, position: to + 1 };
        }
        throw new Error('Unknown action.');
      },
    },
    {
      name: 'set_fullscreen',
      description: 'Enter or leave fullscreen.',
      parameters: obj({ on: bool('true to enter, false to leave.') }, ['on']),
      run: async ({ on }) => {
        const active = Boolean(document.fullscreenElement);
        if (on === active) return { ok: true, fullscreen: active };
        try {
          if (on) await document.documentElement.requestFullscreen();
          else await document.exitFullscreen();
          return { ok: true, fullscreen: on };
        } catch {
          // Browsers only allow fullscreen right after a click or key press.
          const { settings } = ctx();
          settings.setSettingsView('main');
          settings.setShowSettings(true);
          return { ok: false, error: 'The browser blocked fullscreen because it needs a direct click. The settings menu is open; click "Enter Fullscreen".' };
        }
      },
    },
    {
      name: 'manage_uploads',
      description: 'List, rename or delete media the user uploaded: background images, background videos or music files.',
      parameters: obj({
        kind: str('Media kind.', { enum: Object.keys(MEDIA_KINDS) }),
        action: str('Action.', { enum: ['list', 'rename', 'delete'] }),
        item: str('Item id or name (rename/delete).'),
        new_name: str('New name (rename).'),
      }, ['kind', 'action']),
      run: async ({ kind, action, item: query, new_name: newName }) => {
        const c = ctx();
        const handler = MEDIA_KINDS[kind];
        if (!handler) throw new Error('Unknown kind.');
        const items = handler.list(c);
        if (action === 'list') return { items: items.map((item) => ({ id: item.id, name: item.name })) };
        const item = findByName(items, query);
        if (!item) throw new Error(`No uploaded ${kind} "${query}".`);
        if (action === 'rename') {
          if (!handler.rename) throw new Error(`Uploaded ${kind}s cannot be renamed.`);
          const name = String(newName || '').trim().slice(0, 60);
          if (!name) throw new Error('new_name is required.');
          handler.rename(c, item, name);
          return { ok: true };
        }
        if (action === 'delete') {
          await handler.remove(c, item);
          return { ok: true, deleted: item.name };
        }
        throw new Error('Unknown action.');
      },
    },
  ];

  const createTools = [
    {
      name: 'update_theme',
      description: 'Edit a custom theme\'s colours or name (built-in themes cannot be changed; use create_theme to make a variant).',
      parameters: obj({
        name: str('Existing custom theme name.'),
        new_name: str('Optional new name.'),
        bg: str('Background hex.'),
        card: str('Card hex.'),
        accent: str('Accent hex.'),
        text: str('Text hex.'),
        apply: bool('Switch to it (default true).'),
      }, ['name']),
      run: (args) => {
        const { settings } = ctx();
        const theme = settings.themes.find((item) => norm(item.name) === norm(args.name));
        if (!theme) throw new Error(`No theme "${args.name}". Use list_options "themes".`);
        if (theme.isDefault !== false) throw new Error(`"${theme.name}" is built in; use create_theme to make a custom variant.`);
        const next = {
          name: String(args.new_name || theme.name).trim().slice(0, 30),
          bg: args.bg !== undefined ? requireHex(args.bg, 'bg') : theme.bg,
          card: args.card !== undefined ? requireHex(args.card, 'card') : theme.card,
          accent: args.accent !== undefined ? requireHex(args.accent, 'accent') : theme.accent,
          text: args.text !== undefined ? requireHex(args.text, 'text') : theme.text,
        };
        if (norm(next.name) !== norm(theme.name)) {
          if (settings.themes.some((item) => norm(item.name) === norm(next.name))) throw new Error(`A theme named "${next.name}" already exists.`);
          settings.deleteTheme(theme);
        }
        const saved = settings.addCustomTheme(next);
        if (args.apply !== false || settings.theme?.name === theme.name) settings.setTheme(saved);
        return { ok: true, theme: saved.name };
      },
    },
    {
      name: 'update_routine',
      description: 'Edit a routine: rename, change description or replace its steps. Built-in routines are copied into a custom routine first.',
      parameters: obj({
        routine: str('Routine id or name.'),
        name: str('New name.'),
        description: str('New description.'),
        steps: { type: 'array', items: stepSchema, description: 'Replacement steps.' },
      }, ['routine']),
      run: ({ routine: query, name, description, steps }) => {
        const routine = findByName(listRoutines(), query);
        if (!routine) throw new Error(`No routine "${query}". Use list_options "routines".`);
        const isCustom = getCustomTimers().some((item) => item.id === routine.id);
        const exercises = steps ? normalizeSteps(steps) : routine.exercises;
        const saved = saveCustomTimer({
          ...routine,
          id: isCustom ? routine.id : undefined,
          name: String(name || (isCustom ? routine.name : `${routine.name} (custom)`)).slice(0, 60),
          description: description !== undefined ? String(description).slice(0, 200) : routine.description,
          exercises,
          duration: getTotalDurationSec(exercises, 'sec'),
          metadata: { ...routine.metadata, createdAt: isCustom ? routine.metadata?.createdAt : undefined },
        });
        window.dispatchEvent(new Event('timers-updated'));
        return { ok: true, id: saved.id, name: saved.name, copied: !isCustom };
      },
    },
  ];

  const imageConfig = getImageGenerationConfig();
  if (imageConfig.available) {
    createTools.push({
      name: 'generate_image',
      description: 'Create an image with AI and save it to the Background Images gallery, where the user or you can pick it later. Optionally use it as the background right away or add it to a slideshow. Takes up to a minute.',
      parameters: obj({
        prompt: str('Detailed description of the image. Backgrounds work best without text and with calm areas behind the timer.'),
        name: str('Gallery name for the image.'),
        orientation: str('Image shape (landscape suits backgrounds).', { enum: Object.keys(IMAGE_SIZES) }),
        set_as_background: bool('Use it as the background now (default true).'),
        add_to_slideshow: str('Optional slideshow name to add it to.'),
      }, ['prompt', 'name']),
      run: async ({ prompt, name, orientation = 'landscape', set_as_background: setAsBackground = true, add_to_slideshow: slideshow }) => {
        const text = String(prompt || '').trim().slice(0, 4000);
        const label = String(name || '').trim().slice(0, 60);
        if (!text || !label) throw new Error('prompt and name are required.');
        toast('Generating image…');
        const config = getImageGenerationConfig();
        const blob = await generateImage({ ...config, prompt: text, size: IMAGE_SIZES[orientation] || IMAGE_SIZES.landscape });
        const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png';
        const file = new File([blob], `${label}.${extension}`, { type: blob.type || 'image/png' });
        const { images, videos, slides } = ctx().media.background;
        const image = await images.uploadBackgroundImage(file);
        if (slideshow) {
          const set = findByName(slides.slideSets || [], slideshow);
          if (!set) throw new Error(`Image saved as "${image.name}", but there is no slideshow "${slideshow}".`);
          slides.addImageToSet(set.id, image.id);
        }
        if (setAsBackground) {
          await tick();
          videos.setSelectedVideoId('None');
          slides.setActiveSlideSetId(null);
          images.setSelectedBackgroundId(image.id);
        }
        toast(`Image "${image.name}" added to the gallery`);
        return { ok: true, id: image.id, name: image.name, background: Boolean(setAsBackground) };
      },
    });
  }

  return allowCreate ? [...tools, ...createTools] : tools;
}

export const _featureInternals = { describeCard, durationFields, findCard, validTimeZone };
