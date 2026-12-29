import React from 'react';
import { RotateCcw } from 'lucide-react';
import { SettingsBackButton } from './headerShared';
import { useDesign } from '../../design/DesignContext';
import { DESIGN_PRESETS } from '../../design/designSchema';
import { Button, Chip } from '../ui';

const ACCENTS = ['#a5b4fc', '#7dd3fc', '#86efac', '#fcd34d', '#fda4af', '#c4b5fd', '#5eead4', '#fdba74'];

const OPTION_GROUPS = [
  { id: 'ambience', label: 'Background', path: ['effects', 'ambience'], options: [['aurora', 'Aurora'], ['glow', 'Glow'], ['none', 'Plain']] },
  { id: 'surface', label: 'Sections', path: ['effects', 'surfaceStyle'], options: [['soft', 'Soft'], ['outlined', 'Outlined'], ['flat', 'Flat']] },
  { id: 'shape', label: 'Shape', path: ['shape', 'controlShape'], options: [['pill', 'Pill'], ['rounded', 'Rounded'], ['square', 'Square']] },
  { id: 'density', label: 'Spacing', path: ['density'], options: [['compact', 'Compact'], ['comfortable', 'Comfortable'], ['spacious', 'Spacious']] },
  { id: 'timerFont', label: 'Timer font', path: ['typography', 'timerFont'], options: [['rounded', 'Rounded'], ['system', 'System'], ['serif', 'Serif'], ['mono', 'Mono']] },
  { id: 'nav', label: 'Phone navigation', path: ['layout', 'navPosition'], options: [['top', 'Top'], ['bottom', 'Bottom']] },
];

const readPath = (obj, path) => path.reduce((value, key) => value?.[key], obj);
const buildPatch = (path, value) => path.reduceRight((acc, key) => ({ [key]: acc }), value);

// Live design controls; everything goes through the same applyDesign API the LLM uses.
export default function DesignSettingsView({ theme, setSettingsView }) {
  const { design, resolved, applyDesign, applyPreset, resetDesign } = useDesign();

  return (
    <div className="ff-design-panel">
      <div className="ff-settings__header">
        <SettingsBackButton theme={theme} onBack={() => setSettingsView('main')} />
        <div className="ff-settings__title ff-settings__title--inline">Design</div>
      </div>

      <section className="ff-design-panel__group" aria-labelledby="design-presets">
        <div id="design-presets" className="ff-label">Style</div>
        <div className="ff-chip-row ff-chip-row--wrap">
          {Object.entries(DESIGN_PRESETS).map(([id, preset]) => (
            <Chip key={id} onClick={() => applyPreset(id)}>{preset.label}</Chip>
          ))}
        </div>
      </section>

      <section className="ff-design-panel__group" aria-labelledby="design-accent">
        <div id="design-accent" className="ff-label">Accent</div>
        <div className="ff-swatch-row">
          {ACCENTS.map((color) => (
            <button
              key={color}
              type="button"
              className="ff-swatch"
              aria-label={`Accent ${color}`}
              aria-pressed={resolved.accent.toLowerCase() === color}
              onClick={() => applyDesign({ colors: { accent: color } })}
              style={{ background: color }}
            />
          ))}
        </div>
      </section>

      {OPTION_GROUPS.map((group) => {
        const current = readPath(design, group.path);
        return (
          <section key={group.id} className="ff-design-panel__group" aria-labelledby={`design-${group.id}`}>
            <div id={`design-${group.id}`} className="ff-label">{group.label}</div>
            <div className="ff-chip-row ff-chip-row--wrap">
              {group.options.map(([value, text]) => (
                <Chip key={value} pressed={current === value} onClick={() => applyDesign(buildPatch(group.path, value))}>
                  {text}
                </Chip>
              ))}
            </div>
          </section>
        );
      })}

      <Button variant="ghost" size="sm" icon={<RotateCcw size={14} aria-hidden="true" />} onClick={resetDesign}>
        Reset design
      </Button>
    </div>
  );
}
