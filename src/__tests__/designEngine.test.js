import { DEFAULT_DESIGN, DESIGN_PRESETS } from '../design/designSchema';
import {
  applyDesignPatch,
  buildCssVars,
  getHeaderActionLayout,
  getLabel,
  loadDesign,
  migrateStoredDesign,
  resolveDesign,
} from '../design/designEngine';
import { installDesignApi } from '../design/designApi';
import { getContrastRatio } from '../utils/colorContrast';

const base = loadDesign(null);
const theme = { bg: '#000000', card: '#1a1a1a', accent: '#3b82f6', text: '#ffffff', borderRadius: 12 };

describe('migrateStoredDesign', () => {
  test('moves the old top navigation default to the bottom and keeps other fields', () => {
    const migrated = JSON.parse(migrateStoredDesign(JSON.stringify({ density: 'compact', layout: { navPosition: 'top', showPresence: false } })));
    expect(migrated).toEqual({ density: 'compact', layout: { navPosition: 'bottom', showPresence: false } });
  });

  test('leaves missing, bottom and unparsable designs untouched', () => {
    expect(migrateStoredDesign(null)).toBeNull();
    const bottom = JSON.stringify({ layout: { navPosition: 'bottom' } });
    expect(migrateStoredDesign(bottom)).toBe(bottom);
    expect(migrateStoredDesign('{oops')).toBe('{oops');
  });
});

describe('applyDesignPatch', () => {
  test('applies valid fields and reports invalid ones without dropping the rest', () => {
    const { design, errors, ok } = applyDesignPatch(base, {
      colors: { accent: '#ff0000', bg: 'red; } body { display:none' },
      shape: { buttonStyle: 'neon' },
      density: 'compact',
      bogus: true,
    });

    expect(ok).toBe(false);
    expect(design.colors).toEqual({ accent: '#ff0000' });
    expect(design.shape.buttonStyle).toBe(DEFAULT_DESIGN.shape.buttonStyle);
    expect(design.density).toBe('compact');
    expect(errors).toEqual(expect.arrayContaining([
      'design.colors.bg: invalid format',
      expect.stringMatching(/^design\.shape\.buttonStyle/),
      'design.bogus: unknown property',
    ]));
  });

  test('null removes colour and label overrides', () => {
    const withOverrides = applyDesignPatch(base, {
      colors: { accent: '#00ff00' },
      content: { labels: { 'tab.rooms': 'Spaces' } },
    }).design;
    expect(getLabel(withOverrides, 'tab.rooms')).toBe('Spaces');

    const { design } = applyDesignPatch(withOverrides, {
      colors: { accent: null },
      content: { labels: { 'tab.rooms': null } },
    });
    expect(design.colors).toEqual({});
    expect(getLabel(design, 'tab.rooms')).toBe('Focus Rooms');
  });

  test('clamps numbers, dedupes lists and rejects empty required lists', () => {
    const { design, errors } = applyDesignPatch(base, {
      typography: { scale: 9 },
      layout: { mainTabs: ['timer', 'timer', 'rooms'], timerTypes: [] },
    });
    expect(design.typography.scale).toBe(1.25);
    expect(design.layout.mainTabs).toEqual(['timer', 'rooms']);
    expect(design.layout.timerTypes).toEqual(DEFAULT_DESIGN.layout.timerTypes);
    expect(errors).toEqual(['design.layout.timerTypes: needs at least 1 item(s)']);
  });

  test('hidden actions are removed from the header and settings can never be hidden', () => {
    const { design, errors } = applyDesignPatch(base, {
      layout: { headerActions: ['achievements', 'settings'], hiddenActions: ['achievements', 'settings'] },
    });
    expect(errors).toHaveLength(1);
    const layout = getHeaderActionLayout(design, ['cleanMode', 'achievements', 'info', 'settings']);
    expect(layout.inline).toEqual(['settings']);
    expect(layout.overflow).toEqual(['cleanMode', 'info']);
  });

  test('every preset is valid against the schema', () => {
    Object.values(DESIGN_PRESETS).forEach(({ patch }) => {
      expect(applyDesignPatch(base, patch).errors).toEqual([]);
    });
  });
});

describe('loadDesign', () => {
  test('recovers from corrupt or partially invalid storage', () => {
    expect(loadDesign('{not json')).toEqual(base);
    expect(loadDesign(JSON.stringify({ density: 'spacious', colors: { accent: 'nope' } })).density).toBe('spacious');
  });
});

describe('resolveDesign', () => {
  test('falls back to a readable text colour when an override would be illegible', () => {
    const design = applyDesignPatch(base, { colors: { surface: '#ffffff', bg: '#ffffff', text: '#fefefe' } }).design;
    const resolved = resolveDesign(design, theme);
    expect(getContrastRatio(resolved.text, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  test('glass makes surfaces translucent and pill controls fully round', () => {
    const design = applyDesignPatch(base, { effects: { glass: true, surfaceOpacity: 0.5 }, shape: { controlShape: 'pill' } }).design;
    const vars = buildCssVars(design, resolveDesign(design, theme));
    expect(vars['--ff-surface']).toBe('rgba(26, 26, 26, 0.5)');
    expect(vars['--ff-control-radius']).toBe('999px');
  });
});

describe('installDesignApi', () => {
  test('exposes a JSON-safe API that accepts string patches', () => {
    let current = base;
    const target = {};
    const controller = {
      getDesign: () => current,
      applyDesign: (patch) => {
        const result = applyDesignPatch(current, patch);
        current = result.design;
        return result;
      },
      resetDesign: () => applyDesignPatch(DEFAULT_DESIGN, {}),
    };
    const uninstall = installDesignApi(controller, target);

    expect(target.focusFit.design.applyDesign('{"density":"spacious"}').design.density).toBe('spacious');
    expect(target.focusFit.design.applyDesign('nope').ok).toBe(false);
    expect(target.focusFit.design.applyPreset('missing').ok).toBe(false);
    expect(target.focusFit.design.tool.parameters.properties.colors).toBeDefined();

    uninstall();
    expect(target.focusFit.design).toBeUndefined();
  });
});
