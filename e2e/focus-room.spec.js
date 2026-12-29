import { test, expect } from '@playwright/test';
import {
  TIMER_SECONDS,
  openApp,
  participants,
  expirationDialog,
  openRoomsTab,
  createRoom,
  copyShareLink,
} from './helpers';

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
    await bob.page.getByRole('button', { name: `Join: ${roomName}` }).click();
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

test('a second user joins through the share link', async ({ browser }) => {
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
