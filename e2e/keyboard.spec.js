import { test, expect } from '@playwright/test';
import {
  TIMER_SECONDS,
  SHORT_TIMER,
  openApp,
  participants,
  expirationDialog,
  tabTo,
  expectFocusVisible,
} from './helpers';

// Keyboard-only flows: no mouse clicks, only Tab / Shift+Tab / Enter / Space / Escape and typing.

const liveRegion = (page) => page.getByTestId('live-region');

async function typeInto(page, locator, text) {
  await tabTo(page, locator);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type(text);
}

test('timer flow with the keyboard only', async ({ browser }) => {
  const { context, page } = await openApp(browser);
  try {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const timerTab = page.getByRole('navigation', { name: 'Main sections' }).getByRole('button', { name: 'Timer', exact: true });
    await tabTo(page, timerTab);
    await page.keyboard.press('Enter');
    await expect(timerTab).toHaveAttribute('aria-current', 'page');

    await typeInto(page, page.getByRole('spinbutton', { name: 'Hours' }), '0');
    await typeInto(page, page.getByRole('spinbutton', { name: 'Minutes' }), '0');
    await typeInto(page, page.getByRole('spinbutton', { name: 'Seconds' }), '4');

    // Start: focus moves to the running timer's controls
    await tabTo(page, page.getByRole('button', { name: 'Start timer' }));
    await page.keyboard.press('Enter');
    const pause = page.getByRole('button', { name: 'Pause timer' });
    await expectFocusVisible(pause);
    await expect(liveRegion(page)).toHaveText(/Timer started, 4 seconds remaining/);

    // Pause and resume with Space on the same toggle button
    await page.keyboard.press('Space');
    await expectFocusVisible(page.getByRole('button', { name: 'Resume timer' }));
    await expect(liveRegion(page)).toHaveText(/Timer paused/);
    await page.keyboard.press('Space');
    await expectFocusVisible(pause);
    await expect(liveRegion(page)).toHaveText('Timer resumed');

    // Every control is reachable
    const restart = page.getByRole('button', { name: 'Restart timer' });
    await tabTo(page, restart);
    await page.keyboard.press('Enter');
    await tabTo(page, page.getByRole('button', { name: 'Stop timer' }));
    await tabTo(page, page.getByRole('button', { name: 'Repeat timer' }));
    await tabTo(page, restart, { backwards: true });

    // Finishing opens the celebration dialog with focus inside; Escape closes it
    const celebration = page.getByRole('dialog', { name: 'Well Done!' });
    await expect(celebration).toBeVisible({ timeout: 15_000 });
    await expectFocusVisible(celebration.getByRole('button', { name: 'Done' }));
    await expect(liveRegion(page)).toHaveText(/Timer finished/);
    await page.keyboard.press('Tab');
    await expectFocusVisible(celebration.getByRole('button', { name: 'Start Again' }));
    await page.keyboard.press('Tab');
    await expectFocusVisible(celebration.getByRole('button', { name: 'Done' }));
    await page.keyboard.press('Escape');
    await expect(celebration).toBeHidden();

    // A preset starts a new run; Stop (reset) brings the timer form back
    await tabTo(page, page.getByRole('button', { name: '5m', exact: true }));
    await page.keyboard.press('Enter');
    await expectFocusVisible(pause);
    await tabTo(page, page.getByRole('button', { name: 'Stop timer' }));
    await page.keyboard.press('Enter');
    await expect(liveRegion(page)).toHaveText('Timer stopped');
    await tabTo(page, page.getByRole('button', { name: 'Start timer' }));
  } finally {
    await context.close();
  }
});

test('focus room create, join and start with the keyboard only', async ({ browser }) => {
  const roomName = `E2E Keyboard Room ${Date.now()}`;
  const alice = await openApp(browser, { seedTimer: true });
  const bob = await openApp(browser);

  const openRoomsWithKeyboard = async (page) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await tabTo(page, page.getByRole('navigation', { name: 'Main sections' }).getByRole('button', { name: 'Focus Rooms' }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Focus Rooms' })).toBeVisible();
  };

  try {
    const { page } = alice;
    await openRoomsWithKeyboard(page);

    // The dialog takes focus, Escape closes it and focus returns to the opener
    const createButton = page.getByRole('button', { name: 'Create Room' });
    await tabTo(page, createButton);
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Create Focus Room' });
    await expect(dialog).toBeVisible();
    const roomNameInput = dialog.getByRole('textbox', { name: 'Room Name *' });
    await expect(roomNameInput).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expectFocusVisible(createButton);

    // Focus stays trapped inside the dialog
    await page.keyboard.press('Enter');
    await expect(roomNameInput).toBeFocused();
    const closeButton = dialog.getByRole('button', { name: 'Close' });
    await page.keyboard.press('Shift+Tab');
    await expectFocusVisible(closeButton);
    // Shift+Tab from the first control wraps to the last one, still inside the dialog
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await expect(closeButton).not.toBeFocused();
    await page.keyboard.press('Tab');
    await expect(closeButton).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(roomNameInput).toBeFocused();

    await page.keyboard.type(roomName);
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('textbox', { name: 'Your Display Name *' })).toBeFocused();
    await page.keyboard.type('Alice');
    await tabTo(page, dialog.getByRole('button', { name: 'Available Timers' }));
    await page.keyboard.press('Space');
    const timerChoice = dialog.getByRole('button', { name: new RegExp(SHORT_TIMER.name) });
    await tabTo(page, timerChoice);
    await page.keyboard.press('Space');
    await expect(timerChoice).toHaveAttribute('aria-pressed', 'true');
    await tabTo(page, dialog.getByRole('button', { name: 'Create Room', exact: true }));
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();

    // Inside the room, focus lands on the room heading
    const aliceHeading = page.getByRole('heading', { name: roomName });
    await expect(aliceHeading).toBeFocused();
    await expect(participants(page, 1)).toBeVisible();

    // Bob searches and joins with the keyboard
    await openRoomsWithKeyboard(bob.page);
    await typeInto(bob.page, bob.page.getByRole('searchbox', { name: 'Search rooms' }), roomName);
    await tabTo(bob.page, bob.page.getByRole('button', { name: `Join: ${roomName}` }));
    await bob.page.keyboard.press('Enter');
    await expect(bob.page.getByRole('heading', { name: roomName })).toBeFocused();
    await expect(participants(page, 2)).toBeVisible();
    await expect(liveRegion(page)).toHaveText(/Someone joined the room\. 2 participants/);

    // Alice starts the session
    await tabTo(page, page.getByRole('button', { name: 'Start Timer' }));
    await page.keyboard.press('Enter');
    await expect(page.getByText('Time Remaining')).toBeVisible();

    // When it ends, the expiration dialog takes focus; both leave with the keyboard
    for (const user of [alice, bob]) {
      const expired = expirationDialog(user.page);
      await expect(expired).toBeVisible({ timeout: (TIMER_SECONDS + 15) * 1000 });
      await expect(expired.locator(':focus')).toHaveCount(1);
    }
    await tabTo(bob.page, expirationDialog(bob.page).getByRole('button', { name: 'Leave Room' }));
    await bob.page.keyboard.press('Enter');
    await expect(bob.page.getByRole('heading', { name: 'Focus Rooms' })).toBeVisible();

    await tabTo(page, expirationDialog(page).getByRole('button', { name: /Close Room Now/ }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Focus Rooms' })).toBeVisible();
  } finally {
    await alice.context.close();
    await bob.context.close();
  }
});

test('music library with the keyboard only', async ({ browser }) => {
  const { context, page } = await openApp(browser);
  try {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await tabTo(page, page.getByRole('button', { name: 'Settings', exact: true }));
    await page.keyboard.press('Enter');
    const menu = page.getByRole('dialog', { name: 'Settings' });
    await tabTo(page, menu.getByRole('button', { name: 'Sound Settings', exact: true }));
    await page.keyboard.press('Enter');
    const opener = menu.getByRole('button', { name: 'Open music uploads' });
    await tabTo(page, opener);
    await page.keyboard.press('Enter');

    // Focus moves into the dialog and the section tabs follow the arrow keys
    const dialog = page.getByRole('dialog', { name: 'Music Library' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(':focus')).toHaveCount(1);
    const library = dialog.getByRole('tab', { name: /Library/ });
    const connections = dialog.getByRole('tab', { name: /Connections/ });
    await tabTo(page, library);
    await expect(library).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expectFocusVisible(connections);
    await expect(connections).toHaveAttribute('aria-selected', 'true');
    await expect(dialog.getByRole('tabpanel', { name: /Connections/ })).toBeVisible();
    await page.keyboard.press('Home');
    await expectFocusVisible(library);
    await expect(dialog.getByRole('tabpanel', { name: /Library/ })).toBeVisible();

    // The upload control and search field are reachable
    await tabTo(page, dialog.getByRole('button', { name: /Upload/ }).first());
    await tabTo(page, dialog.getByRole('searchbox'));

    // Escape closes only the music library and focus returns to its opener
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(menu).toBeVisible();
    await expect(opener).toBeFocused();
  } finally {
    await context.close();
  }
});

test('achievements and statistics with the keyboard only', async ({ browser }) => {
  const { context, page } = await openApp(browser);
  try {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const opener = page.getByRole('button', { name: 'Achievements', exact: true });
    await tabTo(page, opener);
    await page.keyboard.press('Enter');

    // Focus lands on the panel heading; its controls follow in tab order
    const heading = page.getByRole('heading', { name: 'Achievements', level: 2 });
    await expect(heading).toBeFocused();
    const panel = page.getByRole('region', { name: 'Achievements' });
    await expect(panel.getByRole('list', { name: /Achievements/ })).toBeVisible();
    await tabTo(page, panel.getByRole('button', { name: 'Close achievements' }));

    // Escape closes the panel and focus returns to the header button
    await page.keyboard.press('Escape');
    await expect(heading).toBeHidden();
    await expect(opener).toBeFocused();

    // Reopen and close with the close button
    await page.keyboard.press('Enter');
    await expect(heading).toBeFocused();
    await tabTo(page, panel.getByRole('button', { name: 'Close achievements' }));
    await page.keyboard.press('Enter');
    await expect(heading).toBeHidden();
    await expect(opener).toBeFocused();
  } finally {
    await context.close();
  }
});
