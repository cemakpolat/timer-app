import { act, renderHook } from '@testing-library/react';
import usePrefersReducedMotion, { prefersReducedMotion } from '../hooks/usePrefersReducedMotion';

function mockMatchMedia(initial) {
  const listeners = new Set();
  const mediaQuery = {
    matches: initial,
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
  };
  window.matchMedia = vi.fn(() => mediaQuery);
  return {
    listeners,
    change(matches) {
      mediaQuery.matches = matches;
      listeners.forEach((listener) => listener());
    },
  };
}

describe('usePrefersReducedMotion', () => {
  const originalMatchMedia = window.matchMedia;
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it('reflects the media query and follows changes', () => {
    const media = mockMatchMedia(false);
    const { result, unmount } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(false);

    act(() => media.change(true));
    expect(result.current).toBe(true);

    unmount();
    expect(media.listeners.size).toBe(0);
  });

  it('prefersReducedMotion() reads the current setting', () => {
    mockMatchMedia(true);
    expect(prefersReducedMotion()).toBe(true);
    window.matchMedia = undefined;
    expect(prefersReducedMotion()).toBe(false);
  });
});
