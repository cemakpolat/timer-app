import { test, expect } from '@playwright/test';
import {
  openHome,
  openApp,
  openMainTab,
  openTimerType,
  activeTimer,
  toasts,
} from './helpers';

// Functional coverage of the Timer section: countdown, presets, interval, stopwatch,
// the saved-timer library ("Blocks"), the routine builder ("Composite") and share links.

const digits = (page) => activeTimer(page).getByText(/^\d\d:\d\d$/).first();
const celebration = (page) => page.getByRole('dialog', { name: 'Well Done!' });

async function setDuration(page, { h = '0', m = '0', s }) {
  await page.getByRole('spinbutton', { name: 'Hours' }).fill(h);
  await page.getByRole('spinbutton', { name: 'Minutes' }).fill(m);
  await page.getByRole('spinbutton', { name: 'Seconds' }).fill(s);
}

async function createSavedTimer(page, { name, seconds, group }) {
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.getByRole('textbox', { name: 'Timer name' }).fill(name);
  await page.getByRole('combobox', { name: 'Duration unit' }).click();
  await page.getByRole('option', { name: 'Sec', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Duration in seconds' }).fill(String(seconds));
  await page.getByRole('textbox', { name: 'Group' }).fill(group);
  await page.getByRole('button', { name: 'Create Timer' }).click();
  await expect(page.getByRole('button', { name: `Start ${name}` })).toBeVisible();
}

async function expectFrozen(locator, ms = 1500) {
  const before = await locator.textContent();
  await locator.page().waitForTimeout(ms);
  await expect(locator).toHaveText(before);
}

test.describe('countdown timer', () => {
  test('start, pause, resume, finish and start again', async ({ browser }) => {
    const { context, page } = await openHome(browser);
    try {
      await openMainTab(page, 'Timer');
      await setDuration(page, { s: '5' });
      await page.getByRole('button', { name: 'Start timer' }).click();

      await expect(activeTimer(page)).toBeVisible();
      // Navigation is hidden while a timer runs
      await expect(page.getByRole('navigation', { name: 'Main sections' })).toBeHidden();
      await expect(digits(page)).toHaveText(/00:0[45]/);
      await expect(digits(page)).toHaveText(/00:0[0-3]/);

      await page.getByRole('button', { name: 'Pause timer' }).click();
      await expect(page.getByRole('button', { name: 'Resume timer' })).toBeVisible();
      await expectFrozen(digits(page));

      await page.getByRole('button', { name: 'Resume timer' }).click();
      await expect(page.getByRole('button', { name: 'Pause timer' })).toBeVisible();

      await expect(celebration(page)).toBeVisible({ timeout: 15_000 });
      await expect(celebration(page)).toContainText(/Total Time\s*00:05/);
      await celebration(page).getByRole('button', { name: 'Start Again' }).click();
      await expect(celebration(page)).toBeHidden();
      await expect(digits(page)).toHaveText(/00:0[45]/);

      await page.getByRole('button', { name: 'Stop timer' }).click();
      await expect(activeTimer(page)).toBeHidden();
      await expect(page.getByRole('button', { name: 'Start timer' })).toBeVisible();
    } finally {
      await context.close();
    }
  });

  // Known bug: restartTimer() in useTimerController only pauses and resumes, it never resets the time
  test('restart resets the countdown to its full duration', async ({ browser }) => {
    test.fail();
    const { context, page } = await openHome(browser);
    try {
      await openMainTab(page, 'Timer');
      await setDuration(page, { s: '30' });
      await page.getByRole('button', { name: 'Start timer' }).click();
      await expect(digits(page)).toHaveText(/00:2[0-7]/, { timeout: 10_000 });
      await page.getByRole('button', { name: 'Restart timer' }).click();
      await expect(digits(page)).toHaveText(/00:(30|29)/, { timeout: 3_000 });
    } finally {
      await context.close();
    }
  });

  test('quick presets start immediately and can be stopped', async ({ browser }) => {
    const { context, page } = await openHome(browser);
    try {
      await openMainTab(page, 'Timer');
      for (const [preset, pattern] of [['5m', /(05:00|04:5\d)/], ['15m', /(15:00|14:5\d)/], ['25m', /(25:00|24:5\d)/]]) {
        await page.getByRole('group', { name: 'Quick presets' }).getByRole('button', { name: preset, exact: true }).click();
        await expect(digits(page)).toHaveText(pattern);
        await page.getByRole('button', { name: 'Stop timer' }).click();
        await expect(activeTimer(page)).toBeHidden();
      }
    } finally {
      await context.close();
    }
  });

  test('a zero duration does not start the timer', async ({ browser }) => {
    const { context, page } = await openHome(browser);
    try {
      await openMainTab(page, 'Timer');
      await setDuration(page, { s: '0' });
      await page.getByRole('button', { name: 'Start timer' }).click();
      await expect(activeTimer(page)).toBeHidden();
    } finally {
      await context.close();
    }
  });

  test('repeat restarts the countdown instead of celebrating, and is remembered', async ({ browser }) => {
    const { context, page } = await openHome(browser);
    try {
      await openMainTab(page, 'Timer');
      await setDuration(page, { s: '2' });
      await page.getByRole('button', { name: 'Start timer' }).click();
      const repeat = page.getByRole('button', { name: 'Repeat timer' });
      await expect(repeat).toHaveAttribute('aria-pressed', 'false');
      await repeat.click();
      await expect(repeat).toHaveAttribute('aria-pressed', 'true');

      // Runs past the end at least once and comes back to the full duration
      await expect(digits(page)).toHaveText('00:00', { timeout: 10_000 });
      await expect(digits(page)).toHaveText('00:02', { timeout: 10_000 });
      await expect(celebration(page)).toBeHidden();

      await page.getByRole('button', { name: 'Stop timer' }).click();
      await page.reload();
      await openMainTab(page, 'Timer');
      await page.getByRole('group', { name: 'Quick presets' }).getByRole('button', { name: '5m', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Repeat timer' })).toHaveAttribute('aria-pressed', 'true');
    } finally {
      await context.close();
    }
  });

  test('completing a timer unlocks the "First Steps" achievement', async ({ browser }) => {
    const { context, page } = await openHome(browser);
    try {
      const achievements = page.getByRole('region', { name: 'Achievements' });
      await page.getByRole('button', { name: 'Achievements', exact: true }).click();
      await expect(achievements.getByText('0 of 8 unlocked')).toBeVisible();
      await expect(achievements.getByRole('heading', { name: 'First Steps (locked)' })).toBeVisible();
      await achievements.getByRole('button', { name: 'Close achievements' }).click();

      await openMainTab(page, 'Timer');
      await setDuration(page, { s: '2' });
      await page.getByRole('button', { name: 'Start timer' }).click();
      await expect(celebration(page)).toBeVisible({ timeout: 15_000 });
      await celebration(page).getByRole('button', { name: 'Done' }).click();
      await expect(celebration(page)).toBeHidden();

      await page.getByRole('button', { name: 'Achievements', exact: true }).click();
      await expect(achievements.getByText(/^[1-9] of 8 unlocked$/)).toBeVisible();
      await expect(achievements.getByRole('heading', { name: 'First Steps (unlocked)' })).toBeVisible();
    } finally {
      await context.close();
    }
  });
});

test.describe('interval timer', () => {
  test('alternates work and rest for every round, then celebrates', async ({ browser }) => {
    const { context, page } = await openHome(browser);
    try {
      await openTimerType(page, 'Interval');
      await page.getByRole('spinbutton', { name: 'Work (sec)' }).fill('2');
      await page.getByRole('spinbutton', { name: 'Rest (sec)' }).fill('1');
      await page.getByRole('spinbutton', { name: 'Rounds' }).fill('2');
      await page.getByRole('button', { name: 'Start Interval' }).click();

      await expect(activeTimer(page).getByText('Round 1 of 2')).toBeVisible();
      await expect(activeTimer(page).getByText('Round 2 of 2')).toBeVisible({ timeout: 10_000 });
      await expect(celebration(page)).toBeVisible({ timeout: 15_000 });
      await expect(celebration(page)).toContainText(/Interval/);
      await celebration(page).getByRole('button', { name: 'Done' }).click();
      await expect(activeTimer(page)).toBeHidden();
    } finally {
      await context.close();
    }
  });

  test('an emptied field falls back to 0 on blur', async ({ browser }) => {
    const { context, page } = await openHome(browser);
    try {
      await openTimerType(page, 'Interval');
      const rounds = page.getByRole('spinbutton', { name: 'Rounds' });
      await rounds.fill('');
      await rounds.blur();
      await expect(rounds).toHaveValue('0');
    } finally {
      await context.close();
    }
  });
});

test('stopwatch counts up, pauses, resumes and stops', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await openTimerType(page, 'Stopwatch');
    await expect(page.getByRole('heading', { name: 'Stopwatch' })).toBeVisible();
    await expect(page.getByText('00:00', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Reset stopwatch' }).click();
    await expect(page.getByText('00:00', { exact: true })).toBeVisible();

    // Running, it uses the shared active-timer controls (no repeat for a stopwatch)
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(page.getByTestId('live-region')).toHaveText('Stopwatch started');
    await expect(page.getByRole('button', { name: 'Repeat timer' })).toHaveCount(0);
    await expect(digits(page)).toHaveText(/00:0[2-9]/);

    await page.getByRole('button', { name: 'Pause timer' }).click();
    await expectFrozen(digits(page));
    await page.getByRole('button', { name: 'Resume timer' }).click();
    const paused = await digits(page).textContent();
    await expect(digits(page)).not.toHaveText(paused);

    await page.getByRole('button', { name: 'Stop timer' }).click();
    await expect(activeTimer(page)).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Main sections' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test.describe('saved timers (Blocks)', () => {
  test('create, collapse, start, delete and persist a custom timer', async ({ browser }) => {
    const { context, page } = await openHome(browser);
    try {
      await openTimerType(page, 'Blocks');
      await expect(page.getByRole('heading', { name: 'Your Timers' })).toBeVisible();

      const create = page.getByRole('button', { name: 'Create', exact: true });
      await create.click();
      await expect(create).toHaveAttribute('aria-expanded', 'true');
      const createButton = page.getByRole('button', { name: 'Create Timer' });
      await expect(createButton).toBeDisabled();

      await page.getByRole('textbox', { name: 'Timer name' }).fill('E2E Plank');
      await page.getByRole('spinbutton', { name: 'Duration in minutes' }).fill('3');
      await page.getByRole('combobox', { name: 'Duration unit' }).click();
      await page.getByRole('option', { name: 'Sec', exact: true }).click();
      await expect(page.getByRole('spinbutton', { name: 'Duration in seconds' })).toHaveValue('3');
      await page.getByRole('textbox', { name: 'Group' }).fill('E2E Group');
      const swatches = page.getByRole('group', { name: 'Timer colour' }).getByRole('button');
      await swatches.nth(2).click();
      await expect(swatches.nth(2)).toHaveAttribute('aria-pressed', 'true');
      await createButton.click();

      const group = page.getByRole('button', { name: 'E2E Group (1)' });
      await expect(group).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByText('3 sec')).toBeVisible();

      // Collapse / expand a single group and all groups
      await group.click();
      await expect(group).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByRole('button', { name: 'Start E2E Plank' })).toBeHidden();
      await page.getByRole('button', { name: 'Expand All' }).click();
      await expect(page.getByRole('button', { name: 'Start E2E Plank' })).toBeVisible();
      await page.getByRole('button', { name: 'Collapse All' }).click();
      await expect(page.getByRole('button', { name: 'Start Pomodoro' })).toBeHidden();
      await page.getByRole('button', { name: 'Expand All' }).click();

      // Saved timers survive a reload
      await page.reload();
      await openTimerType(page, 'Blocks');
      await page.getByRole('button', { name: 'Start E2E Plank' }).click();
      await expect(digits(page)).toHaveText(/00:0[1-3]/);
      await expect(celebration(page)).toBeVisible({ timeout: 15_000 });
      await expect(celebration(page)).toContainText(/Total Time\s*00:03/);
      await celebration(page).getByRole('button', { name: 'Done' }).click();

      // Delete: cancel keeps it, confirm removes it
      await openTimerType(page, 'Blocks');
      await page.getByRole('button', { name: 'Delete E2E Plank' }).click();
      await page.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.getByRole('button', { name: 'Start E2E Plank' })).toBeVisible();
      await page.getByRole('button', { name: 'Delete E2E Plank' }).click();
      await expect(page.getByText('Delete "E2E Plank"?')).toBeVisible();
      await page.getByRole('button', { name: 'Delete', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Start E2E Plank' })).toBeHidden();
      await expect(page.getByRole('button', { name: /^E2E Group/ })).toBeHidden();
    } finally {
      await context.close();
    }
  });

  test('cancel closes the create form without saving', async ({ browser }) => {
    const { context, page } = await openHome(browser);
    try {
      await openTimerType(page, 'Blocks');
      await page.getByRole('button', { name: 'Create', exact: true }).click();
      await page.getByRole('textbox', { name: 'Timer name' }).fill('Never saved');
      await page.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.getByRole('textbox', { name: 'Timer name' })).toBeHidden();
      await expect(page.getByText('Never saved')).toBeHidden();
    } finally {
      await context.close();
    }
  });
});

test.describe('routine builder (Composite)', () => {
  async function openBuilder(browser) {
    const app = await openHome(browser);
    await openTimerType(app.page, 'Blocks');
    for (const name of ['Warm Up', 'Cool Down']) {
      await createSavedTimer(app.page, { name, seconds: 2, group: 'E2E' });
    }
    await openTimerType(app.page, 'Composite');
    await expect(app.page.getByRole('heading', { name: 'Routine Builder' })).toBeVisible();
    return app;
  }

  test('build, reorder, remove steps and run the sequence', async ({ browser }) => {
    const { context, page } = await openBuilder(browser);
    try {
      await page.getByRole('textbox', { name: 'Sequence name' }).fill('E2E Flow');
      await page.getByRole('button', { name: 'Add Warm Up to routine' }).click();
      await page.getByRole('button', { name: 'Add Cool Down to routine' }).click();
      await page.getByRole('button', { name: 'Add Warm Up to routine' }).click();

      const steps = page.getByRole('list', { name: 'Routine steps' }).getByRole('listitem');
      await expect(steps).toHaveCount(3);
      await expect(page.getByText('3 steps • 1 min')).toBeVisible();

      await page.getByRole('button', { name: 'Remove Warm Up' }).last().click();
      await expect(steps).toHaveCount(2);
      await page.getByRole('button', { name: 'Move Cool Down up' }).click();
      await expect(steps.first()).toContainText('Cool Down');
      await expect(page.getByRole('button', { name: 'Move Cool Down up' })).toBeDisabled();

      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await expect(activeTimer(page).getByText('Step 1 of 2: Cool Down')).toBeVisible();
      await expect(activeTimer(page).getByText('Step 2 of 2: Warm Up')).toBeVisible({ timeout: 10_000 });
      await expect(celebration(page)).toBeVisible({ timeout: 15_000 });
      await expect(celebration(page)).toContainText('E2E Flow');
    } finally {
      await context.close();
    }
  });

  test('save a sequence into the library with its metadata', async ({ browser }) => {
    const { context, page } = await openBuilder(browser);
    try {
      await page.getByRole('button', { name: 'Add Warm Up to routine' }).click();
      await page.getByRole('button', { name: 'Add Cool Down to routine' }).click();
      const save = page.getByRole('button', { name: 'Save', exact: true });
      await expect(save).toBeDisabled();

      await page.getByRole('textbox', { name: 'Sequence name' }).fill('E2E Saved Flow');
      await page.getByRole('textbox', { name: 'Description' }).fill('Saved by e2e');
      await page.getByRole('combobox', { name: 'Session type' }).click();
      await page.getByRole('option', { name: '🎯 Focus Session' }).click();
      await page.getByRole('textbox', { name: 'Emoji' }).fill('🚀');
      const preview = page.locator('.ff-preview');
      await expect(preview).toContainText('Saved by e2e');
      await expect(preview).toContainText('Focus Session');
      await expect(preview).toContainText('2 steps • 1 min');
      await save.click();

      await expect(page.getByRole('button', { name: 'Sequences (1)' })).toBeVisible();
      await expect(page.getByText('2 steps')).toBeVisible();
      // Sequences can't be nested into another sequence
      await expect(page.getByRole('button', { name: 'Add E2E Saved Flow to routine' })).toHaveCount(0);

      await page.reload();
      await openTimerType(page, 'Blocks');
      await expect(page.getByRole('button', { name: 'Start E2E Saved Flow' })).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('the builder can be closed and reopened', async ({ browser }) => {
    const { context, page } = await openBuilder(browser);
    try {
      const close = page.getByRole('button', { name: 'Close', exact: true });
      await close.click();
      await expect(page.getByRole('textbox', { name: 'Sequence name' })).toBeHidden();
      await page.getByRole('button', { name: 'Build Routine' }).click();
      await expect(page.getByRole('textbox', { name: 'Sequence name' })).toBeVisible();
    } finally {
      await context.close();
    }
  });
});

test.describe('share links', () => {
  test('a shared countdown link loads the timer for another user', async ({ browser }) => {
    const alice = await openHome(browser);
    const bob = await openApp(browser);
    try {
      const { page } = alice;
      await alice.context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await openMainTab(page, 'Timer');
      await expect(page.getByRole('button', { name: 'Share' })).toBeHidden();
      await setDuration(page, { m: '2', s: '5' });
      await page.getByRole('button', { name: 'Share' }).click();
      await expect(page.getByRole('heading', { name: /Link Copied/ })).toBeVisible();
      await expect(toasts(page)).toContainText('Timer link copied to clipboard!');
      const link = await page.evaluate(() => navigator.clipboard.readText());
      expect(link).toMatch(/\?timer=/);
      await page.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(page.getByRole('heading', { name: /Link Copied/ })).toBeHidden();

      await bob.page.goto(link);
      await expect(toasts(bob.page)).toContainText('Timer loaded: 02:05');
      await expect(bob.page).toHaveURL(/\/$/);
    } finally {
      await alice.context.close();
      await bob.context.close();
    }
  });

  test('a shared interval link loads work, rest and rounds', async ({ browser }) => {
    const alice = await openHome(browser);
    const bob = await openApp(browser);
    try {
      const { page } = alice;
      await alice.context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await openTimerType(page, 'Interval');
      await page.getByRole('spinbutton', { name: 'Work (sec)' }).fill('45');
      await page.getByRole('spinbutton', { name: 'Rest (sec)' }).fill('15');
      await page.getByRole('spinbutton', { name: 'Rounds' }).fill('6');
      await page.getByRole('button', { name: 'Share' }).click();
      const link = await page.evaluate(() => navigator.clipboard.readText());

      await bob.page.goto(link);
      await expect(toasts(bob.page)).toContainText('Interval loaded: 45s / 15s × 6');
      await openTimerType(bob.page, 'Interval');
      await expect(bob.page.getByRole('spinbutton', { name: 'Work (sec)' })).toHaveValue('45');
      await expect(bob.page.getByRole('spinbutton', { name: 'Rest (sec)' })).toHaveValue('15');
      await expect(bob.page.getByRole('spinbutton', { name: 'Rounds' })).toHaveValue('6');
    } finally {
      await alice.context.close();
      await bob.context.close();
    }
  });

  test('sharing a timer group copies an import link', async ({ browser }) => {
    const { context, page } = await openHome(browser);
    try {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await openTimerType(page, 'Blocks');
      await page.getByRole('button', { name: 'Share Group' }).first().click();
      await expect(toasts(page)).toContainText('Share link copied to clipboard!');
      const link = await page.evaluate(() => navigator.clipboard.readText());
      const payload = JSON.parse(Buffer.from(new URL(link).searchParams.get('import'), 'base64').toString());
      expect(payload.group).toBe('Work');
      expect(payload.timers.map((t) => t.name)).toContain('Pomodoro');
    } finally {
      await context.close();
    }
  });
});
