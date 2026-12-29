import {
  DEFAULT_LABELS,
  DESIGN_JSON_SCHEMA,
  DESIGN_PRESETS,
  HEADER_ACTION_IDS,
  LABEL_KEYS,
  MAIN_TAB_IDS,
  TIMER_TYPE_IDS,
} from './designSchema';

const clone = (value) => JSON.parse(JSON.stringify(value));

export const DESIGN_TOOL_DESCRIPTION = 'Change the look, layout and UI copy of the Focus & Fit app live. '
  + 'Send only the fields you want to change; objects are deep-merged, arrays replace, null resets a colour or label to its default. '
  + 'Colours must be hex. Unknown or invalid fields are rejected and reported back in `errors`.';

// Exposes window.focusFit.design so an LLM integration (or devtools) can drive the design at runtime.
export function installDesignApi(controller, target = typeof window !== 'undefined' ? window : undefined) {
  if (!target) return () => {};

  const run = (fn) => {
    const result = fn();
    return { ok: result.ok, errors: result.errors, design: clone(result.design) };
  };

  const api = {
    version: 1,
    getDesign: () => clone(controller.getDesign()),
    applyDesign: (patch) => {
      let parsed = patch;
      if (typeof patch === 'string') {
        try {
          parsed = JSON.parse(patch);
        } catch {
          return { ok: false, errors: ['design patch is not valid JSON'], design: clone(controller.getDesign()) };
        }
      }
      return run(() => controller.applyDesign(parsed));
    },
    applyPreset: (id) => {
      if (!DESIGN_PRESETS[id]) {
        return { ok: false, errors: [`unknown preset "${id}"`], design: clone(controller.getDesign()) };
      }
      return run(() => controller.applyDesign(DESIGN_PRESETS[id].patch));
    },
    resetDesign: () => run(() => controller.resetDesign()),
    listPresets: () => Object.entries(DESIGN_PRESETS).map(([id, preset]) => ({ id, label: preset.label })),
    getSchema: () => clone(DESIGN_JSON_SCHEMA),
    describe: () => ({
      headerActions: [...HEADER_ACTION_IDS],
      mainTabs: [...MAIN_TAB_IDS],
      timerTypes: [...TIMER_TYPE_IDS],
      labels: { ...DEFAULT_LABELS },
      labelKeys: [...LABEL_KEYS],
      presets: Object.keys(DESIGN_PRESETS),
    }),
    // Ready-made function-calling tool definition (OpenAI/Anthropic style)
    tool: {
      name: 'apply_design',
      description: DESIGN_TOOL_DESCRIPTION,
      parameters: clone(DESIGN_JSON_SCHEMA),
    },
  };

  target.focusFit = { ...(target.focusFit || {}), design: api };

  return () => {
    if (target.focusFit?.design === api) delete target.focusFit.design;
  };
}
