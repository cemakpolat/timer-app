import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openApp, openRoomsTab, createRoom, waitForAnimationsToSettle } from './helpers';
import { THEMES } from '../src/utils/constants.js';

const WCAG_TAGS = ['wcag2a', 'wcag2aa'];

function formatViolations(violations) {
  return violations
    .map((v) => `${v.id} (${v.impact}): ${v.help}\n${v.nodes.map((n) => `  - ${n.target.join(' ')}: ${n.failureSummary?.split('\n').slice(1).join(' ')}`).join('\n')}`)
    .join('\n');
}

async function expectNoViolations(page, { include } = {}) {
  // Colours sampled mid-transition would give false contrast results
  await waitForAnimationsToSettle(page);
  let builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  if (include) builder = builder.include(include);
  const { violations } = await builder.analyze();
  // Soft so one run reports every page's violations, not just the first
  expect.soft(violations.map((v) => v.id), formatViolations(violations)).toEqual([]);
}

test.describe('axe accessibility checks', () => {
  test('home page', async ({ browser }) => {
    const { context, page } = await openApp(browser);
    try {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoViolations(page);
    } finally {
      await context.close();
    }
  });

  test('Timer tab with a running timer', async ({ browser }) => {
    const { context, page } = await openApp(browser);
    try {
      await page.goto('/');
      await page.getByRole('button', { name: 'Timer', exact: true }).click();
      await expectNoViolations(page);
      await page.getByRole('button', { name: '5m', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Pause timer' })).toBeVisible();
      await expectNoViolations(page);
    } finally {
      await context.close();
    }
  });

  test('Focus Rooms list and Create Room dialog', async ({ browser }) => {
    const { context, page } = await openApp(browser, { seedTimer: true });
    try {
      await openRoomsTab(page);
      await expectNoViolations(page);

      await page.getByRole('button', { name: 'Create Room' }).click();
      const dialog = page.getByRole('dialog', { name: 'Create Focus Room' });
      await expect(dialog).toBeVisible();
      await expectNoViolations(page, { include: '[role="dialog"]' });
    } finally {
      await context.close();
    }
  });

  test('inside a room', async ({ browser }) => {
    const { context, page } = await openApp(browser, { seedTimer: true });
    try {
      await createRoom(page, `A11y Room ${Date.now()}`);
      await expectNoViolations(page);
    } finally {
      await context.close();
    }
  });
});

// Screens outside the main flow: header dialogs, settings sub-views and the media libraries
async function openSettingsView(page, viewName) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Settings' });
  await expect(menu).toBeVisible();
  if (viewName) await menu.getByRole('button', { name: viewName, exact: true }).click();
  return menu;
}

test.describe('axe accessibility checks: secondary screens', () => {
  test('header dialogs: features, feedback, world clocks, support', async ({ browser }) => {
    const { context, page } = await openApp(browser);
    try {
      await page.goto('/');
      for (const [button, dialogName] of [
        ['App Features', /Welcome/],
        ['Send Feedback', /Share Your Ideas/],
        ['World Clocks', /World Clocks/],
        ['Support developers', /Support This App/],
      ]) {
        // Support is a featured header button; the rest live in the "More" menu
        if (button === 'Support developers') {
          await page.getByRole('button', { name: button, exact: true }).click();
        } else {
          await page.getByRole('button', { name: 'More', exact: true }).click();
          await page.getByRole('menuitem', { name: button, exact: true }).click();
        }
        const dialog = page.getByRole('dialog', { name: dialogName });
        await expect(dialog).toBeVisible();
        await expectNoViolations(page, { include: '[role="dialog"]' });
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
      }
    } finally {
      await context.close();
    }
  });

  test('achievements and statistics', async ({ browser }) => {
    const { context, page } = await openApp(browser);
    try {
      await page.goto('/');
      await page.getByRole('button', { name: 'Achievements', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Achievements' })).toBeVisible();
      await expectNoViolations(page);
      await page.getByRole('button', { name: /Create Time Capsule/ }).click();
      await expectNoViolations(page);
    } finally {
      await context.close();
    }
  });

  test('settings menu and sub-views', async ({ browser }) => {
    const { context, page } = await openApp(browser);
    try {
      await openSettingsView(page);
      await expectNoViolations(page, { include: '[role="dialog"]' });
      for (const view of ['Design', 'Themes', 'Sound Settings', 'Scenes', 'Timer Visualization', 'Data & Backup', 'Break Reminders']) {
        const menu = await openSettingsView(page, view);
        await expect(menu.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
        await expectNoViolations(page, { include: '[role="dialog"]' });
      }

      // Break reminders with the per-reminder switches and interval sliders showing
      const reminders = await openSettingsView(page, 'Break Reminders');
      await reminders.getByRole('switch', { name: 'Break Reminders' }).click();
      await expect(reminders.getByRole('slider').first()).toBeVisible();
      await expectNoViolations(page, { include: '[role="dialog"]' });
    } finally {
      await context.close();
    }
  });

  test('theme opacity, border radius and theme editor dialogs', async ({ browser }) => {
    const { context, page } = await openApp(browser);
    try {
      for (const [button, dialogName] of [
        ['Adjust Theme Opacity', /Opacity/],
        ['Adjust Border Radius', /Border Radius/],
        ['Create New Theme', /Theme/],
      ]) {
        const menu = await openSettingsView(page, 'Themes');
        await menu.getByRole('button', { name: button }).click();
        const dialog = page.getByRole('dialog', { name: dialogName }).last();
        await expect(dialog).toBeVisible();
        await expectNoViolations(page, { include: '[role="dialog"]' });
      }
    } finally {
      await context.close();
    }
  });

  test('scene customization dialog', async ({ browser }) => {
    const { context, page } = await openApp(browser);
    try {
      const menu = await openSettingsView(page, 'Scenes');
      await menu.getByRole('button', { name: /Rain Cinematic Fine/ }).first().click();
      await menu.getByRole('button', { name: 'Edit Current Effect' }).click();
      const dialog = page.getByRole('dialog', { name: /Customize/ });
      await expect(dialog).toBeVisible();
      await expectNoViolations(page, { include: '[role="dialog"]' });
    } finally {
      await context.close();
    }
  });

  test('music library', async ({ browser }) => {
    const { context, page } = await openApp(browser);
    try {
      const menu = await openSettingsView(page, 'Sound Settings');
      await menu.getByRole('button', { name: 'Open music uploads' }).click();
      const dialog = page.getByRole('dialog', { name: /Music Library/ });
      await expect(dialog).toBeVisible();
      await expectNoViolations(page, { include: '[role="dialog"]' });
      await dialog.getByRole('tab', { name: /Connections/ }).click();
      await expectNoViolations(page, { include: '[role="dialog"]' });
    } finally {
      await context.close();
    }
  });

  test('background images, slide sets, videos and media uploads', async ({ browser }) => {
    const { context, page } = await openApp(browser);
    try {
      const menu = await openSettingsView(page, 'Background Images');
      await expectNoViolations(page, { include: '[role="dialog"]' });

      await menu.getByRole('button', { name: 'Open image uploads' }).click();
      const uploads = page.getByRole('dialog', { name: /Image/ }).last();
      await expect(uploads).toBeVisible();
      await expectNoViolations(page, { include: '[role="dialog"]' });
      await page.keyboard.press('Escape');
      await expect(uploads).toBeHidden();

      await menu.getByRole('tab', { name: /Slides/ }).click();
      await expectNoViolations(page, { include: '[role="dialog"]' });

      await menu.getByRole('tab', { name: /Video/ }).click();
      await expectNoViolations(page, { include: '[role="dialog"]' });
      await menu.getByRole('button', { name: 'Open video uploads' }).click();
      const videoUploads = page.getByRole('dialog', { name: /Video/ }).last();
      await expect(videoUploads).toBeVisible();
      await expectNoViolations(page, { include: '[role="dialog"]' });
    } finally {
      await context.close();
    }
  });
});

// Built-in themes the default-theme checks above don't cover: light backgrounds with dark
// text, a mid-tone background and pale accents
const EXTRA_THEMES = ['Spring', 'Sydney Beach', 'Snowfall', 'London Fog'];

async function expectThemeApplied(page, themeName) {
  const { bg } = THEMES.find((theme) => theme.name === themeName);
  const rgb = bg.match(/[0-9a-f]{2}/gi).map((channel) => parseInt(channel, 16));
  await expect(page.locator('.app-container')).toHaveCSS('background-color', `rgb(${rgb.join(', ')})`);
}

test.describe('colour contrast in other themes', () => {
  for (const themeName of EXTRA_THEMES) {
    test(`${themeName}: home page and Timer tab with a running timer`, async ({ browser }) => {
      const { context, page } = await openApp(browser, { themeName });
      try {
        await page.goto('/');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expectThemeApplied(page, themeName);
        await expectNoViolations(page);

        await page.getByRole('button', { name: 'Timer', exact: true }).click();
        await expectNoViolations(page);
        await page.getByRole('button', { name: '5m', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Pause timer' })).toBeVisible();
        await expectNoViolations(page);
      } finally {
        await context.close();
      }
    });
  }

  test('Spring: inside a room', async ({ browser }) => {
    const { context, page } = await openApp(browser, { seedTimer: true, themeName: 'Spring' });
    try {
      await createRoom(page, `A11y Spring Room ${Date.now()}`);
      await expectThemeApplied(page, 'Spring');
      await expectNoViolations(page);
    } finally {
      await context.close();
    }
  });
});
