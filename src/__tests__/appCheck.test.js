import { initAppCheck } from '../services/firebase/appCheck';

const mockInitializeAppCheck = jest.fn();
jest.mock('firebase/app-check', () => ({
  initializeAppCheck: (...args) => mockInitializeAppCheck(...args),
  ReCaptchaV3Provider: function ReCaptchaV3Provider(key) { this.key = key; },
}));

describe('initAppCheck (1.16)', () => {
  beforeEach(() => {
    // CRA resets mock implementations before each test
    mockInitializeAppCheck.mockReturnValue({ appCheck: true });
    delete window.FIREBASE_APPCHECK_DEBUG_TOKEN;
  });

  it('does nothing without a reCAPTCHA site key', async () => {
    await expect(initAppCheck({}, { NODE_ENV: 'production' })).resolves.toBeNull();
    expect(mockInitializeAppCheck).not.toHaveBeenCalled();
  });

  it('enables App Check with auto refresh when a site key is set', async () => {
    const app = { name: 'app' };
    await expect(initAppCheck(app, { NODE_ENV: 'production', REACT_APP_RECAPTCHA_SITE_KEY: 'site-key' }))
      .resolves.toEqual({ appCheck: true });
    expect(mockInitializeAppCheck).toHaveBeenCalledWith(app, {
      provider: expect.objectContaining({ key: 'site-key' }),
      isTokenAutoRefreshEnabled: true,
    });
    expect(window.FIREBASE_APPCHECK_DEBUG_TOKEN).toBeUndefined();
  });

  it('uses the debug token outside production only', async () => {
    const env = { REACT_APP_RECAPTCHA_SITE_KEY: 'k', REACT_APP_APPCHECK_DEBUG_TOKEN: 'dbg' };
    await initAppCheck({}, { ...env, NODE_ENV: 'production' });
    expect(window.FIREBASE_APPCHECK_DEBUG_TOKEN).toBeUndefined();
    await initAppCheck({}, { ...env, NODE_ENV: 'development' });
    expect(window.FIREBASE_APPCHECK_DEBUG_TOKEN).toBe('dbg');
  });
});
