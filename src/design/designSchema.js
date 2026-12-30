// Single source of truth for the design spec. The same JSON Schema validates/sanitizes
// patches (from settings buttons or an LLM) and is exported for LLM tool-calling.

export const HEADER_ACTION_IDS = ['cleanMode', 'achievements', 'worldClocks', 'info', 'feedback', 'support', 'settings'];
export const MAIN_TAB_IDS = ['rooms', 'timer', 'routines'];
export const TIMER_TYPE_IDS = ['interval', 'timerblocks', 'stopwatch', 'composite'];
export const FONT_IDS = ['system', 'rounded', 'serif', 'mono', 'humanist'];
export const BUTTON_STYLES = ['solid', 'soft', 'outline', 'ghost'];
export const CONTROL_SHAPES = ['rounded', 'pill', 'square'];
export const DENSITIES = ['compact', 'comfortable', 'spacious'];
export const SHADOWS = ['none', 'soft', 'strong'];
export const AMBIENCES = ['none', 'glow', 'aurora'];
export const SURFACE_STYLES = ['soft', 'outlined', 'flat'];

// Every piece of UI copy an LLM may rewrite, with the default text.
export const DEFAULT_LABELS = {
  'tab.rooms': 'Focus Rooms',
  'tab.timer': 'Timer',
  'tab.routines': 'Routines',
  'timerType.interval': 'Interval',
  'timerType.timerblocks': 'Blocks',
  'timerType.stopwatch': 'Stopwatch',
  'timerType.composite': 'Composite',
  'action.cleanMode': 'Clean mode',
  'action.achievements': 'Achievements',
  'action.worldClocks': 'World Clocks',
  'action.info': 'App Features',
  'action.feedback': 'Send Feedback',
  'action.support': 'Support developers',
  'action.supportShort': 'Support',
  'action.settings': 'Settings',
  'action.more': 'More',
  'presence.suffix': 'people focusing right now',
  'rooms.heading': 'Focus Rooms',
  'rooms.create': 'Create Room',
  'rooms.searchPlaceholder': 'Search rooms by name or description...',
  'rooms.join': 'Join',
  'interval.heading': 'Interval Timer',
  'interval.start': 'Start Interval',
  'library.heading': 'Your Timers',
  'library.create': 'Create',
  'timer.heading': 'Timer',
  'timer.description': 'Set a duration or tap a preset to start instantly.',
  'timer.start': 'Start',
  'timer.pause': 'Pause',
  'timer.resume': 'Resume',
  'stopwatch.heading': 'Stopwatch',
  'composite.heading': 'Routine Builder',
  'composite.description': 'Chain timers into a sequence, then start it or save it as a routine.',
  'routines.templates': 'Template Routines',
  'routines.mine': 'My Routines',
  'routines.new': 'New Routine',
  'routines.searchPlaceholder': 'Search routines...',
  'routines.startSolo': 'Start Solo',
};
export const LABEL_KEYS = Object.keys(DEFAULT_LABELS);

const hexColor = {
  type: ['string', 'null'],
  pattern: '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$',
  description: 'Hex colour (#rgb or #rrggbb). null = use the active theme colour.',
};
const uniqueIdList = (ids, description) => ({
  type: 'array',
  items: { type: 'string', enum: ids },
  uniqueItems: true,
  description,
});

export const DESIGN_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Focus & Fit design patch',
  description: 'Partial design spec. Objects are deep-merged into the current design; arrays replace; null resets a colour or label to its default.',
  type: 'object',
  additionalProperties: false,
  properties: {
    colors: {
      type: 'object',
      additionalProperties: false,
      description: 'Colour overrides on top of the selected theme. Picking a theme in settings clears these.',
      properties: {
        bg: hexColor,
        surface: hexColor,
        accent: hexColor,
        text: hexColor,
        success: hexColor,
        warning: hexColor,
        danger: hexColor,
      },
    },
    shape: {
      type: 'object',
      additionalProperties: false,
      properties: {
        radius: { type: ['number', 'null'], minimum: 0, maximum: 32, description: 'Card corner radius in px. null = theme default.' },
        buttonStyle: { type: 'string', enum: BUTTON_STYLES, description: 'Look of primary buttons.' },
        controlShape: { type: 'string', enum: CONTROL_SHAPES, description: 'Shape of buttons, chips and inputs.' },
      },
    },
    density: { type: 'string', enum: DENSITIES },
    typography: {
      type: 'object',
      additionalProperties: false,
      properties: {
        font: { type: 'string', enum: FONT_IDS, description: 'Body/UI font.' },
        titleFont: { type: 'string', enum: FONT_IDS, description: 'App title and headings font.' },
        timerFont: { type: 'string', enum: FONT_IDS, description: 'Countdown digits font.' },
        scale: { type: 'number', minimum: 0.85, maximum: 1.25, description: 'Text size multiplier.' },
      },
    },
    effects: {
      type: 'object',
      additionalProperties: false,
      properties: {
        glass: { type: 'boolean', description: 'Translucent, blurred surfaces.' },
        blur: { type: 'number', minimum: 0, maximum: 40 },
        surfaceOpacity: { type: 'number', minimum: 0.3, maximum: 1, description: 'Card opacity when glass is on.' },
        shadow: { type: 'string', enum: SHADOWS },
        ambience: { type: 'string', enum: AMBIENCES, description: 'Page background: none, a soft accent glow, or slowly drifting aurora colours.' },
        surfaceStyle: { type: 'string', enum: SURFACE_STYLES, description: 'Sections: soft tinted panels, outlined boxes, or flat (no boxes).' },
      },
    },
    layout: {
      type: 'object',
      additionalProperties: false,
      properties: {
        headerActions: uniqueIdList(HEADER_ACTION_IDS, 'Order of configurable inline buttons. Unlisted Clean Mode and Achievements go into "More"; Support stays featured. World Clocks and Settings have fixed positions. App Features and Send Feedback are in Settings.'),
        hiddenActions: uniqueIdList(HEADER_ACTION_IDS.filter((id) => id !== 'settings'), 'Hide configurable header actions (Clean Mode, Achievements or Support). Other accepted IDs are ignored for compatibility.'),
        mainTabs: { ...uniqueIdList(MAIN_TAB_IDS, 'Main sections, in order.'), minItems: 1 },
        timerTypes: { ...uniqueIdList(TIMER_TYPE_IDS, 'Timer types shown in the Timer section, in order.'), minItems: 1 },
        navPosition: { type: 'string', enum: ['top', 'bottom'], description: 'Main navigation placement on phones.' },
        showPresence: { type: 'boolean', description: 'Show the "people focusing" indicator.' },
      },
    },
    content: {
      type: 'object',
      additionalProperties: false,
      properties: {
        appTitle: { type: 'string', minLength: 1, maxLength: 32 },
        labels: {
          type: 'object',
          additionalProperties: false,
          description: 'UI copy overrides. null restores the default text.',
          properties: Object.fromEntries(LABEL_KEYS.map((key) => [key, {
            type: ['string', 'null'], minLength: 1, maxLength: 60, description: `Default: "${DEFAULT_LABELS[key]}"`,
          }])),
        },
      },
    },
  },
};

export const DEFAULT_DESIGN = {
  colors: {},
  shape: { radius: null, buttonStyle: 'solid', controlShape: 'pill' },
  density: 'comfortable',
  typography: { font: 'system', titleFont: 'rounded', timerFont: 'rounded', scale: 1 },
  effects: { glass: true, blur: 24, surfaceOpacity: 0.55, shadow: 'none', ambience: 'aurora', surfaceStyle: 'soft' },
  layout: {
    headerActions: ['cleanMode', 'achievements'],
    hiddenActions: [],
    mainTabs: [...MAIN_TAB_IDS],
    timerTypes: [...TIMER_TYPE_IDS],
    navPosition: 'bottom',
    showPresence: true,
  },
  content: { appTitle: 'Focus & Fit', labels: {} },
};

// Style-only presets: they never touch colours, layout or copy.
export const DESIGN_PRESETS = {
  calm: {
    label: 'Calm',
    patch: { shape: { buttonStyle: 'solid', controlShape: 'pill' }, density: 'comfortable', typography: { font: 'system', titleFont: 'rounded', timerFont: 'rounded', scale: 1 }, effects: { glass: true, blur: 24, surfaceOpacity: 0.55, shadow: 'none', ambience: 'aurora', surfaceStyle: 'soft' } },
  },
  glass: {
    label: 'Glass',
    patch: { shape: { buttonStyle: 'solid', controlShape: 'rounded' }, density: 'comfortable', typography: { font: 'system', titleFont: 'system', timerFont: 'rounded', scale: 1 }, effects: { glass: true, blur: 18, surfaceOpacity: 0.7, shadow: 'soft', ambience: 'glow', surfaceStyle: 'outlined' } },
  },
  minimal: {
    label: 'Minimal',
    patch: { shape: { buttonStyle: 'outline', controlShape: 'rounded' }, density: 'comfortable', typography: { font: 'system', titleFont: 'system', timerFont: 'system', scale: 1 }, effects: { glass: false, blur: 0, surfaceOpacity: 1, shadow: 'none', ambience: 'none', surfaceStyle: 'flat' } },
  },
  bold: {
    label: 'Bold',
    patch: { shape: { buttonStyle: 'solid', controlShape: 'pill' }, density: 'spacious', typography: { font: 'rounded', titleFont: 'rounded', timerFont: 'rounded', scale: 1.08 }, effects: { glass: true, blur: 12, surfaceOpacity: 0.85, shadow: 'strong', ambience: 'glow', surfaceStyle: 'soft' } },
  },
  editorial: {
    label: 'Editorial',
    patch: { shape: { buttonStyle: 'ghost', controlShape: 'square' }, density: 'comfortable', typography: { font: 'humanist', titleFont: 'serif', timerFont: 'serif', scale: 1 }, effects: { glass: false, blur: 0, surfaceOpacity: 1, shadow: 'none', ambience: 'none', surfaceStyle: 'outlined' } },
  },
  compact: {
    label: 'Compact',
    patch: { shape: { buttonStyle: 'soft', controlShape: 'rounded' }, density: 'compact', typography: { font: 'system', titleFont: 'system', timerFont: 'mono', scale: 0.92 }, effects: { glass: true, blur: 14, surfaceOpacity: 0.72, shadow: 'soft', ambience: 'none', surfaceStyle: 'soft' } },
  },
};
