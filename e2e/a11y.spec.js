import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openApp, openRoomsTab, createRoom, waitForAnimationsToSettle } from './helpers';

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
        ['App Features', /Features/],
        ['Send Feedback', /Feedback/],
        ['World Clocks', /World Clocks/],
        ['Support developers', /Support/],
      ]) {
        await page.getByRole('button', { name: button, exact: true }).click();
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
      for (const view of ['Themes', 'Sound Settings', 'Scenes', 'Timer Visualization', 'Data & Backup', 'Break Reminders']) {
        const menu = await openSettingsView(page, view);
        await expect(menu.getByRole('button', { name: 'Back' })).toBeVisible();
        await expectNoViolations(page, { include: '[role="dialog"]' });
      }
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
      await menu.getByRole('button', { name: /^Rain/ }).first().click();
      await openSettingsView(page, 'Scenes');
      await page.getByRole('button', { name: 'Edit Current Effect' }).click();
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
