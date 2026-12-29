import { expect } from '@playwright/test';
import { STORAGE_KEYS } from '../src/utils/constants.js';

// A short saved timer so a room session really runs to completion in a few seconds
// (the "New Timer" presets in the create dialog are whole minutes).
export const TIMER_SECONDS = 8;
export const SHORT_TIMER = {
  id: 'e2e-short-timer',
  name: 'E2E Sprint',
  duration: TIMER_SECONDS,
  unit: 'sec',
};

export const ROOM_NAME_PLACEHOLDER = 'e.g., Deep Work Session, Study Together...';
export const USER_NAME_PLACEHOLDER = "Enter your name (we'll make it unique)...";

// Each browser context is a separate anonymous Firebase user
export async function openApp(browser, { seedTimer = false, reducedMotion, themeName } = {}) {
  const context = await browser.newContext(reducedMotion ? { reducedMotion } : {});
  // Keep the run hermetic: participant avatars are fetched from a third-party service
  await context.route('https://api.dicebear.com/**', (route) => route.abort());
  if (seedTimer) {
    await context.addInitScript((timer) => {
      window.localStorage.setItem('customTimers', JSON.stringify([timer]));
    }, SHORT_TIMER);
  }
  if (themeName) {
    await context.addInitScript(([key, name]) => {
      window.localStorage.setItem(key, name);
    }, [STORAGE_KEYS.SELECTED_THEME_NAME, themeName]);
  }
  const page = await context.newPage();
  return { context, page };
}

// Single-user page with the same hermetic setup as openApp, already on the home page
export async function openHome(browser, options) {
  const app = await openApp(browser, options);
  await app.page.goto('/');
  await expect(app.page.getByRole('heading', { level: 1 })).toBeVisible();
  return app;
}

export const toasts = (page) => page.getByRole('status', { name: 'Notifications' });
export const mainNav = (page) => page.getByRole('navigation', { name: 'Main sections' });
export const activeTimer = (page) => page.getByRole('region', { name: 'Active timer' });

export async function openMainTab(page, name) {
  const tab = mainNav(page).getByRole('button', { name, exact: true });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-current', 'page');
}

export async function openTimerType(page, name) {
  await openMainTab(page, 'Timer');
  const type = page.getByRole('group', { name: 'Timer types' }).getByRole('button', { name, exact: true });
  await type.click();
  await expect(type).toHaveAttribute('aria-pressed', 'true');
}

export async function openSettingsView(page, name) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Settings' });
  await menu.getByRole('button', { name, exact: true }).click();
  await expect(menu.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
  return menu;
}

export const participants = (page, count) => page.getByText(new RegExp(`Participants \\(${count}/\\d+\\)`));
export const expirationDialog = (page) => page.getByRole('dialog', { name: /Timer Expired/ });

export async function openRoomsTab(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Focus Rooms' }).click();
  await expect(page.getByRole('heading', { name: 'Focus Rooms' })).toBeVisible();
}

export async function createRoom(page, roomName) {
  await openRoomsTab(page);
  await page.getByRole('button', { name: 'Create Room' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create Focus Room' });
  await dialog.getByPlaceholder(ROOM_NAME_PLACEHOLDER).fill(roomName);
  await dialog.getByPlaceholder(USER_NAME_PLACEHOLDER).fill('Alice');
  await dialog.getByRole('button', { name: 'Available Timers' }).click();
  await dialog.getByRole('button', { name: new RegExp(SHORT_TIMER.name) }).click();
  await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
  await expect(dialog).toBeHidden();

  // The creator lands inside the room as host
  await expect(page.getByRole('heading', { name: roomName })).toBeVisible();
  await expect(participants(page, 1)).toBeVisible();
}

export async function copyShareLink(page) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Share Room Link' }).click();
  return page.evaluate(() => navigator.clipboard.readText());
}

// The focused element shows the global :focus-visible ring (white outline + dark halo)
export async function expectFocusVisible(locator) {
  await expect(locator).toBeFocused();
  const ring = await locator.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      focusVisible: el.matches(':focus-visible'),
      outlineStyle: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth),
    };
  });
  expect(ring.focusVisible, 'element matches :focus-visible').toBe(true);
  expect(ring.outlineStyle).not.toBe('none');
  expect(ring.outlineWidth).toBeGreaterThanOrEqual(2);
}

// Moves keyboard focus with Tab (or Shift+Tab) until `locator` has it, then checks the focus ring
export async function tabTo(page, locator, { backwards = false, maxPresses = 80 } = {}) {
  await expect(locator).toBeVisible();
  for (let i = 0; i < maxPresses; i += 1) {
    if (await locator.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press(backwards ? 'Shift+Tab' : 'Tab');
  }
  await expectFocusVisible(locator);
}

// Waits until finite CSS transitions/animations (e.g. tab highlight changes) have finished
export async function waitForAnimationsToSettle(page) {
  await page.waitForFunction(() => document.getAnimations().every((animation) => (
    animation.playState !== 'running' || animation.effect?.getComputedTiming().iterations === Infinity
  )));
}
