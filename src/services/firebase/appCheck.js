import { logger } from '../../utils/logger';

/**
 * Turns on Firebase App Check (reCAPTCHA v3) when REACT_APP_RECAPTCHA_SITE_KEY is set.
 * Without a site key this is a no-op, so local development and forks keep working.
 *
 * In development, set REACT_APP_APPCHECK_DEBUG_TOKEN to a debug token registered in the Firebase
 * console (or to "true" to have the SDK print a new one in the browser console).
 *
 * Returns the AppCheck instance, or null when App Check is disabled or failed to start.
 */
export async function initAppCheck(app, env = import.meta.env) {
  const siteKey = env.REACT_APP_RECAPTCHA_SITE_KEY;
  if (!siteKey) return null;

  const debugToken = env.REACT_APP_APPCHECK_DEBUG_TOKEN;
  if (debugToken && env.MODE !== 'production' && typeof window !== 'undefined') {
    window.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken === 'true' ? true : debugToken;
  }

  try {
    const { initializeAppCheck, ReCaptchaV3Provider } = await import('firebase/app-check');
    const appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
    logger.info('Firebase App Check enabled');
    return appCheck;
  } catch (e) {
    // Without App Check, requests still work until enforcement is turned on in the console
    logger.warn('Firebase App Check could not be initialized', e);
    return null;
  }
}
