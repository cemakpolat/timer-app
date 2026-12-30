import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_DESIGN, DESIGN_PRESETS } from './designSchema';
import {
  applyDesignPatch,
  buildCssVars,
  buildDataAttributes,
  designToTheme,
  getLabel,
  loadDesign,
  migrateStoredDesign,
  resolveDesign,
} from './designEngine';
import { installDesignApi } from './designApi';

export const DESIGN_STORAGE_KEY = 'designSpec';
export const NAV_MIGRATION_KEY = 'designNavBottomMigrated';
export const DESIGN_CHANGE_EVENT = 'focusfit:designchange';

const FALLBACK_DESIGN = loadDesign(null);
const noopResult = () => ({ ok: false, errors: ['DesignProvider is not mounted'], design: FALLBACK_DESIGN });

// Fallback lets components render in isolation (tests, storybook) without a provider.
const DesignContext = createContext({
  design: FALLBACK_DESIGN,
  label: (key) => getLabel(FALLBACK_DESIGN, key),
  applyDesign: noopResult,
  applyPreset: noopResult,
  resetDesign: noopResult,
});

const readStoredDesign = () => {
  try {
    const stored = localStorage.getItem(DESIGN_STORAGE_KEY);
    if (localStorage.getItem(NAV_MIGRATION_KEY)) return stored;
    localStorage.setItem(NAV_MIGRATION_KEY, '1');
    return migrateStoredDesign(stored);
  } catch {
    return null;
  }
};

export function useDesignEngine({ theme, committedThemeName }) {
  const [design, setDesign] = useState(() => loadDesign(readStoredDesign()));
  const designRef = useRef(design);

  const commit = useCallback((result) => {
    designRef.current = result.design;
    setDesign(result.design);
    return result;
  }, []);

  const applyDesign = useCallback((patch) => commit(applyDesignPatch(designRef.current, patch)), [commit]);
  const resetDesign = useCallback(() => commit(applyDesignPatch(DEFAULT_DESIGN, {})), [commit]);
  const applyPreset = useCallback((id) => (DESIGN_PRESETS[id] ? applyDesign(DESIGN_PRESETS[id].patch) : noopResult()), [applyDesign]);

  useEffect(() => {
    try {
      localStorage.setItem(DESIGN_STORAGE_KEY, JSON.stringify(design));
    } catch {
      // Storage full or unavailable: the design still applies for this session
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DESIGN_CHANGE_EVENT, { detail: design }));
    }
  }, [design]);

  // Choosing a theme in settings replaces any custom colour overrides
  const lastThemeNameRef = useRef(committedThemeName);
  useEffect(() => {
    if (lastThemeNameRef.current === committedThemeName) return;
    lastThemeNameRef.current = committedThemeName;
    const overrides = Object.keys(designRef.current.colors);
    if (overrides.length > 0) {
      applyDesign({ colors: Object.fromEntries(overrides.map((key) => [key, null])) });
    }
  }, [committedThemeName, applyDesign]);

  const resolved = useMemo(() => resolveDesign(design, theme), [design, theme]);
  const cssVars = useMemo(() => buildCssVars(design, resolved), [design, resolved]);
  const dataAttributes = useMemo(() => buildDataAttributes(design), [design]);
  const uiTheme = useMemo(() => designToTheme(theme, resolved), [theme, resolved]);

  // Variables live on <html> so portals and modals outside the app container pick them up too
  useLayoutEffect(() => {
    const root = document.documentElement;
    Object.entries(cssVars).forEach(([name, value]) => root.style.setProperty(name, value));
    Object.entries(dataAttributes).forEach(([name, value]) => root.setAttribute(name, value));
  }, [cssVars, dataAttributes]);

  useEffect(() => installDesignApi({
    getDesign: () => designRef.current,
    applyDesign,
    resetDesign,
  }), [applyDesign, resetDesign]);

  const label = useCallback((key) => getLabel(design, key), [design]);

  return useMemo(() => ({
    design,
    resolved,
    uiTheme,
    label,
    applyDesign,
    applyPreset,
    resetDesign,
  }), [design, resolved, uiTheme, label, applyDesign, applyPreset, resetDesign]);
}

export function DesignProvider({ value, children }) {
  return <DesignContext.Provider value={value}>{children}</DesignContext.Provider>;
}

export const useDesign = () => useContext(DesignContext);
