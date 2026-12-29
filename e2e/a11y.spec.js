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
