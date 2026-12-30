import { test, expect } from '@playwright/test';
import { openApp, openHome, toasts } from './helpers';

const storage = (page, key) => page.evaluate((k) => window.localStorage.getItem(k), key);

async function openSettingsAction(page, action) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await settings.getByRole('button', { name: action, exact: true }).click();
  await expect(settings).toBeHidden();
}

test('World Clocks stays visible and Settings comes last even with custom overflow', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('designSpec', JSON.stringify({
      layout: {
        headerActions: ['settings', 'info', 'feedback', 'cleanMode'],
        hiddenActions: ['worldClocks'],
      },
    }));
  });
  await page.goto('/');
  const actions = page.locator('.ff-header__actions');
  await expect(actions.getByRole('button', { name: 'World Clocks', exact: true })).toBeVisible();
  await expect(actions.getByRole('button', { name: /App Features|Send Feedback/ })).toHaveCount(0);
  await expect(actions.getByRole('button').last()).toHaveAccessibleName('Settings');
  await actions.getByRole('button', { name: 'More', exact: true }).click();
  await expect(actions.getByRole('menuitem', { name: 'Achievements', exact: true })).toBeVisible();
});

test('world clocks: add, remove, switch style and persist', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    const opener = page.getByRole('button', { name: 'World Clocks', exact: true });
    const actions = page.locator('.ff-header__actions');
    await expect(actions.getByRole('button').last()).toHaveAccessibleName('Settings');
    await expect(actions.getByRole('button', { name: 'More', exact: true })).toHaveCount(0);
    await opener.click();
    let dialog = page.getByRole('dialog', { name: 'World Clocks' });
    const clocks = () => dialog.getByRole('list').getByRole('listitem');
    await expect(clocks()).toHaveCount(3);
    await expect(dialog.getByRole('img', { name: /^New York: \d\d:\d\d (AM|PM)$/ })).toBeVisible();

    const addGroup = dialog.getByRole('group', { name: 'Add clock' });
    await addGroup.getByRole('button', { name: 'Berlin', exact: true }).click();
    await expect(clocks()).toHaveCount(4);
    await expect(dialog.getByRole('heading', { name: 'Berlin', level: 3 })).toBeVisible();
    await expect(dialog.getByText('Europe/Berlin')).toBeVisible();
    // Already-added cities are no longer offered
    await expect(addGroup.getByRole('button', { name: 'Berlin', exact: true })).toHaveCount(0);

    await dialog.getByRole('button', { name: 'Remove Tokyo clock' }).click();
    await expect(clocks()).toHaveCount(3);
    await expect(dialog.getByRole('heading', { name: 'Tokyo' })).toHaveCount(0);

    const digital = dialog.getByRole('group', { name: 'Clock style' }).getByRole('button', { name: 'Digital Clock' });
    await digital.click();
    await expect(digital).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByRole('button', { name: 'Analog Clock' })).toHaveAttribute('aria-pressed', 'false');

    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();

    await page.reload();
    await opener.click();
    dialog = page.getByRole('dialog', { name: 'World Clocks' });
    await expect(dialog.getByRole('heading', { name: 'Berlin', level: 3 })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Tokyo' })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Digital Clock' })).toHaveAttribute('aria-pressed', 'true');
    expect(await storage(page, 'worldClockType')).toBe('digital');
  } finally {
    await context.close();
  }
});

test('world clocks can expand to fill the screen and back', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await page.getByRole('button', { name: 'World Clocks', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'World Clocks' });
    const viewport = page.viewportSize();
    await dialog.getByRole('button', { name: 'Enter full screen' }).click();
    await expect.poll(async () => (await dialog.boundingBox()).width).toBeGreaterThanOrEqual(viewport.width - 1);
    await dialog.getByRole('button', { name: 'Exit full screen' }).click();
    await expect.poll(async () => (await dialog.boundingBox()).width).toBeLessThanOrEqual(800);
  } finally {
    await context.close();
  }
});

test('App Features describes the app and closes with Escape', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await openSettingsAction(page, 'App Features');
    const dialog = page.getByRole('dialog', { name: 'Welcome to Timer App' });
    await expect(dialog.getByRole('heading', { name: 'Focus Rooms & Collaboration' })).toBeVisible();
    await expect(dialog.getByRole('heading', { level: 3 })).toHaveCount(8);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();
  } finally {
    await context.close();
  }
});

test('feedback form requires a message and opens the email client', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await openSettingsAction(page, 'Send Feedback');
    const dialog = page.getByRole('dialog', { name: 'Share Your Ideas' });
    const send = dialog.getByRole('button', { name: 'Send Suggestion' });
    await expect(send).toBeDisabled();
    await dialog.getByRole('textbox', { name: 'Your Name (Optional)' }).fill('E2E Tester');
    await dialog.getByRole('textbox', { name: /^Your Email/ }).fill('e2e@example.com');
    await dialog.getByRole('textbox', { name: /^Your Suggestion or Feedback/ }).fill('Please add a dark mode for clocks');
    await expect(send).toBeEnabled();

    await send.click();
    await expect(toasts(page)).toContainText('Email client opened');
    await expect(dialog.getByText(/Thank you! Your email client should open now/)).toBeVisible();
  } finally {
    await context.close();
  }
});

test('support dialog lets the user pick or enter an amount', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await page.getByRole('button', { name: 'Support developers' }).click();
    const dialog = page.getByRole('dialog', { name: 'Support This App' });
    const amounts = dialog.getByRole('group', { name: 'Choose amount' });
    await expect(amounts.getByRole('button', { name: '$5', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await amounts.getByRole('button', { name: '$20', exact: true }).click();
    await expect(amounts.getByRole('button', { name: '$20', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByRole('button', { name: 'Continue with $20.00' })).toBeVisible();

    await dialog.getByRole('spinbutton', { name: 'Custom amount (USD)' }).fill('7.5');
    await expect(dialog.getByRole('button', { name: 'Continue with $7.50' })).toBeVisible();
    // No payment provider is configured in the e2e build
    await expect(dialog.getByRole('button', { name: /^Continue with/ })).toBeDisabled();

    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
  } finally {
    await context.close();
  }
});

test('returning from a payment provider cleans the support query parameters', async ({ browser }) => {
  const { context, page } = await openApp(browser);
  try {
    await page.goto('/?support=success&amount=10&keep=1');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect.poll(() => new URL(page.url()).search).toBe('?keep=1');
  } finally {
    await context.close();
  }
});

test('returning from a payment provider shows a thank-you or cancel toast', async ({ browser }) => {
  // Known bug: SupportModal dispatches the app-toast event in an effect that runs before
  // ToastProvider has registered its listener, so the toast is lost
  test.fail();
  const { context, page } = await openApp(browser);
  try {
    await page.goto('/?support=success&amount=10');
    await expect(toasts(page)).toContainText('Thank you for your support! $10.00', { timeout: 4000 });

    await page.goto('/?support=cancel');
    await expect(toasts(page)).toContainText('Payment was canceled', { timeout: 4000 });
  } finally {
    await context.close();
  }
});

test('achievements panel shows progress and the daily challenge', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await page.getByRole('button', { name: 'Achievements', exact: true }).click();
    const panel = page.getByRole('region', { name: 'Achievements' });
    await expect(panel.getByText('0 of 8 unlocked')).toBeVisible();
    await expect(panel.getByRole('list', { name: 'Achievements' }).getByRole('listitem')).toHaveCount(8);
    await expect(panel.getByRole('heading', { name: 'Century Club (locked)' })).toBeVisible();
    await expect(panel.getByRole('heading', { name: 'Daily Challenge' })).toBeVisible();
    await expect(panel.getByRole('progressbar')).toBeVisible();

    await panel.getByRole('button', { name: 'Close achievements' }).click();
    await expect(panel).toBeHidden();
  } finally {
    await context.close();
  }
});

test('time capsule: cancel, create and see the pending count', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await page.getByRole('button', { name: 'Achievements', exact: true }).click();
    const panel = page.getByRole('region', { name: 'Achievements' });
    const message = panel.getByRole('textbox', { name: 'Message to your future self' });

    await panel.getByRole('button', { name: 'Create Time Capsule' }).click();
    await expect(message).toBeFocused();
    await message.fill('throwaway');
    await panel.getByRole('button', { name: 'Cancel' }).click();
    await expect(message).toBeHidden();
    await panel.getByRole('button', { name: 'Create Time Capsule' }).click();
    await expect(message).toHaveValue('');

    const send = panel.getByRole('button', { name: 'Send to Future' });
    await expect(send).toBeDisabled();
    await message.fill('Hello future me from e2e');
    await send.click();
    await expect(toasts(page)).toContainText("Time capsule created! You'll see it in 30 days");
    await expect(panel.getByText('You have 1 unopened capsule waiting')).toBeVisible();

    const stored = JSON.parse(await storage(page, 'timeCapsules'));
    expect(stored).toEqual([expect.objectContaining({ message: 'Hello future me from e2e', opened: false })]);
  } finally {
    await context.close();
  }
});

test('a time capsule whose date has passed opens on load', async ({ browser }) => {
  const { context, page } = await openApp(browser);
  try {
    const day = 24 * 60 * 60 * 1000;
    await context.addInitScript((d) => {
      if (window.sessionStorage.getItem('seeded')) return;
      window.sessionStorage.setItem('seeded', '1');
      window.localStorage.setItem('timeCapsules', JSON.stringify([
        { id: 1, message: 'Past me says hi', createdAt: Date.now() - 31 * d, openAt: Date.now() - d, opened: false },
      ]));
    }, day);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Time Capsule Opened!' })).toBeVisible();
    await expect(page.getByText('A message from your past self, 31 days ago:')).toBeVisible();
    await expect(page.getByText('"Past me says hi"')).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Time Capsule Opened!' })).toBeHidden();

    // It is marked as opened and does not pop up again
    await expect.poll(async () => JSON.parse(await storage(page, 'timeCapsules'))[0].opened).toBe(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Time Capsule Opened!' })).toHaveCount(0);
  } finally {
    await context.close();
  }
});
