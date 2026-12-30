import { useLayoutEffect, useRef } from 'react';

// Publishes an element's rendered height as a CSS variable on <html> so fixed layers can stack around it.
export default function useElementHeightVar(varName, active = true) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const element = ref.current;
    const root = document.documentElement;
    if (!active || !element) return undefined;

    const publish = () => root.style.setProperty(varName, `${Math.ceil(element.getBoundingClientRect().height)}px`);
    publish();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      root.style.removeProperty(varName);
    };
  }, [varName, active]);

  return ref;
}
