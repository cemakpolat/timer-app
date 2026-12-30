import { SCENES } from '../features/timer/scenes';
import { getRoomPhaseAmbience, pickStepAmbience, resolveStepAmbience, withStepAmbience } from '../utils/stepAmbience';

describe('stepAmbience', () => {
  afterEach(() => {
    delete SCENES.custom_sunrise;
  });

  it('keeps only built-in media and a single backdrop', () => {
    expect(pickStepAmbience({
      scene: 'coffee',
      ambience: { image: 'forest-trees', video: 'builtin_fire', sound: 'Not a track' },
    })).toEqual({ scene: 'coffee', ambience: { image: 'forest-trees' } });
    expect(pickStepAmbience({ ambience: { image: '/etc/passwd', video: 'nope' } })).toEqual({});
  });

  it('snapshots custom scene colours so members without the scene see the same palette', () => {
    SCENES.custom_sunrise = { name: 'Sunrise', bg: 'linear-gradient(135deg, #ff9a00 0%, rgba(255, 0, 0, 0.5) 100%)', accent: '#ff9a00' };
    const stored = pickStepAmbience({ scene: 'custom_sunrise' });
    expect(stored.sceneStyle).toEqual({ name: 'Sunrise', bg: SCENES.custom_sunrise.bg, accent: '#ff9a00' });

    delete SCENES.custom_sunrise;
    expect(resolveStepAmbience(stored).scene).toMatchObject({ name: 'Sunrise', bg: stored.sceneStyle.bg });
  });

  it('rejects scene backgrounds that could load remote content', () => {
    const step = { scene: 'custom_x', sceneStyle: { bg: 'linear-gradient(url(https://evil.example/t.png))' } };
    expect(pickStepAmbience(step).sceneStyle).toBeUndefined();
    expect(resolveStepAmbience(step).scene).toBeNull();
  });

  it('distinguishes room music, silence and a phase track', () => {
    expect(resolveStepAmbience({}).sound).toBeUndefined();
    expect(resolveStepAmbience({ ambience: { sound: 'None' } }).sound).toBeNull();
    expect(resolveStepAmbience({ ambience: { sound: 'Fireplace' } }).sound).toEqual({ name: 'Fireplace', file: '/sounds/fireplace.mp3' });
  });

  it('switching the backdrop type replaces the previous one', () => {
    const step = withStepAmbience({ name: 'Break', ambience: { image: 'ocean-waves', sound: 'None' } }, { ambience: { image: undefined, video: 'builtin_cloud' } });
    expect(step).toEqual({ name: 'Break', ambience: { video: 'builtin_cloud', sound: 'None' } });
    expect(withStepAmbience(step, { scene: 'none', ambience: { video: undefined, sound: undefined } })).toEqual({ name: 'Break' });
  });

  it('resolves the current room phase with a key that only changes between phases', () => {
    const room = {
      id: 'r1',
      timerType: 'composite',
      currentStep: 1,
      timer: { startedAt: 1000, endsAt: 9000 },
      compositeTimer: { steps: [{ name: 'Focus' }, { name: 'Coffee', scene: 'coffee', ambience: { image: 'mountain-sunset' } }] },
    };
    const phase = getRoomPhaseAmbience(room);
    expect(phase).toMatchObject({
      key: 'r1:1000:1',
      scene: { key: 'coffee' },
      backdrop: { type: 'image', src: '/background-images/mountain-sunset.jpg' },
    });
    expect(getRoomPhaseAmbience({ ...room, timer: null })).toBeNull();
  });
});
