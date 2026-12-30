import { renderHook, act } from '@testing-library/react';
import { useSound } from '../hooks/useSound';

class FakeAudio {
  static instances = [];
  constructor(src = '') {
    this.src = src;
    this.currentSrc = src;
    this.volume = 1;
    this.paused = true;
    this.loop = false;
    this.currentTime = 0;
    this.readyState = 4;
    FakeAudio.instances.push(this);
  }
  play() { this.paused = false; this.currentSrc = this.src; return Promise.resolve(); }
  pause() { this.paused = true; }
  addEventListener() {}
  removeAttribute(name) { if (name === 'src') this.src = ''; }
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeAudio.instances = [];
  vi.stubGlobal('Audio', FakeAudio);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('startAmbient with fadeMs crossfades the previous track out and the new one in', () => {
  const { result } = renderHook(() => useSound({ ambientVolume: 0.4 }));
  const main = result.current.ambientAudioRef.current;

  act(() => result.current.startAmbient('/sounds/fireplace.mp3'));
  main.currentTime = 12;
  act(() => result.current.startAmbient('/sounds/nature-ocean-waves.mp3', { fadeMs: 1000 }));

  const outgoing = FakeAudio.instances.find((audio) => audio !== main);
  expect(outgoing.currentSrc).toBe('/sounds/fireplace.mp3');
  expect(outgoing.currentTime).toBe(12);
  expect(outgoing.paused).toBe(false);
  expect(main.src).toBe('/sounds/nature-ocean-waves.mp3');
  expect(main.volume).toBe(0);

  act(() => vi.advanceTimersByTime(1100));
  expect(main.volume).toBeCloseTo(0.4);
  expect(outgoing.paused).toBe(true);
  expect(outgoing.volume).toBe(0);
});

test('stopAmbient with fadeMs stops the main track at once and fades out a copy', () => {
  const { result } = renderHook(() => useSound({ ambientVolume: 0.4 }));
  const main = result.current.ambientAudioRef.current;

  act(() => result.current.startAmbient('/sounds/fireplace.mp3'));
  act(() => result.current.stopAmbient({ fadeMs: 1000 }));

  expect(main.paused).toBe(true);
  expect(main.volume).toBe(0.4);
  const outgoing = FakeAudio.instances.find((audio) => audio !== main);
  expect(outgoing.paused).toBe(false);

  act(() => vi.advanceTimersByTime(1100));
  expect(outgoing.paused).toBe(true);
});
