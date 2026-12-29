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
