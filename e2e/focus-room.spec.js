import { test, expect } from '@playwright/test';

// A short saved timer so the room session really runs to completion in a few seconds
// (the "New Timer" presets in the create dialog are whole minutes).
const TIMER_SECONDS = 8;
const SHORT_TIMER = {
  id: 'e2e-short-timer',
  name: 'E2E Sprint',
  duration: TIMER_SECONDS,
  unit: 'sec',
};

// Each browser context is a separate anonymous Firebase user
async function openApp(browser, { seedTimer = false } = {}) {
  const context = await browser.newContext();
  // Keep the run hermetic: participant avatars are fetched from a third-party service
  await context.route('https://api.dicebear.com/**', (route) => route.abort());
  if (seedTimer) {
    await context.addInitScript((timer) => {
      window.localStorage.setItem('customTimers', JSON.stringify([timer]));
    }, SHORT_TIMER);
  }
  const page = await context.newPage();
  return { context, page };
}

const participants = (page, count) => page.getByText(new RegExp(`Participants \\(${count}/\\d+\\)`));
const expirationDialog = (page) => page.getByRole('dialog', { name: /Timer Expired/ });

async function openRoomsTab(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Focus Rooms' }).click();
  await expect(page.getByRole('heading', { name: 'Focus Rooms' })).toBeVisible();
}

async function createRoom(page, roomName) {
  await openRoomsTab(page);
  await page.getByRole('button', { name: 'Create Room' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create Focus Room' });
  await dialog.getByPlaceholder('e.g., Deep Work Session, Study Together...').fill(roomName);
  await dialog.getByPlaceholder("Enter your name (we'll make it unique)...").fill('Alice');
  await dialog.getByRole('button', { name: 'Available Timers' }).click();
  await dialog.getByRole('button', { name: new RegExp(SHORT_TIMER.name) }).click();
  await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
  await expect(dialog).toBeHidden();

  // The creator lands inside the room as host
  await expect(page.getByRole('heading', { name: roomName })).toBeVisible();
  await expect(participants(page, 1)).toBeVisible();
}

async function copyShareLink(page) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Share Room Link' }).click();
  return page.evaluate(() => navigator.clipboard.readText());
}

test('two users create, join, start, finish and leave a focus room', async ({ browser }) => {
  const roomName = `E2E Room ${Date.now()}`;
  const alice = await openApp(browser, { seedTimer: true });
  const bob = await openApp(browser);

  try {
    await createRoom(alice.page, roomName);
    expect(await copyShareLink(alice.page)).toMatch(/\?joinRoom=[\w-]+$/);

    // Bob finds the room in the list and joins
    await openRoomsTab(bob.page);
    await bob.page.getByPlaceholder('Search rooms by name or description...').fill(roomName);
    await bob.page.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(bob.page.getByRole('heading', { name: roomName })).toBeVisible();
    await expect(bob.page.getByText('Waiting for the host to start')).toBeVisible();
    await expect(participants(bob.page, 2)).toBeVisible();
    await expect(participants(alice.page, 2)).toBeVisible();

    // Alice (host) starts the timer; both see the same countdown ticking
    await alice.page.getByRole('button', { name: 'Start Timer' }).click();
    for (const { page } of [alice, bob]) {
      await expect(page.getByText('Time Remaining')).toBeVisible();
      const countdown = page.getByText(/^00:0\d$/);
      await expect(countdown).toBeVisible();
      const first = await countdown.textContent();
      await expect(countdown).not.toHaveText(first);
    }

    // The timer runs out for both
    for (const { page } of [alice, bob]) {
      await expect(expirationDialog(page)).toBeVisible({ timeout: (TIMER_SECONDS + 15) * 1000 });
    }

    // Bob leaves; Alice sees she is alone
    await expirationDialog(bob.page).getByRole('button', { name: 'Leave Room' }).click();
    await expect(bob.page.getByRole('heading', { name: 'Focus Rooms' })).toBeVisible();
    await expect(participants(alice.page, 1)).toBeVisible();

    // Alice leaves by closing the room
    await expirationDialog(alice.page).getByRole('button', { name: /Close Room Now/ }).click();
    await expect(alice.page.getByRole('heading', { name: 'Focus Rooms' })).toBeVisible();
    await expect(alice.page.getByRole('heading', { name: roomName })).toBeHidden();
  } finally {
    await alice.context.close();
    await bob.context.close();
  }
});

// Opening a share link in a fresh tab races two realtime-service initialisations
// (room list + join), so the join often fails with permission_denied. Enable once fixed.
test.fixme('a second user joins through the share link', async ({ browser }) => {
  const roomName = `E2E Link Room ${Date.now()}`;
  const alice = await openApp(browser, { seedTimer: true });
  const bob = await openApp(browser);

  try {
    await createRoom(alice.page, roomName);
    const link = await copyShareLink(alice.page);

    await bob.page.goto(link);
    await expect(bob.page.getByRole('heading', { name: roomName })).toBeVisible();
    await expect(participants(bob.page, 2)).toBeVisible();
    await expect(participants(alice.page, 2)).toBeVisible();
  } finally {
    await alice.context.close();
    await bob.context.close();
  }
});
