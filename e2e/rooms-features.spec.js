import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openApp, openRoomsTab, participants, toasts } from './helpers';

// Functional coverage of Focus Room management beyond the join/run flow in focus-room.spec.js:
// create options, list search/filters, room settings, chat, scheduling, calendar export and deletion.

const uniqueName = (prefix) => `${prefix} ${Date.now()}`;
const roomList = (page) => page.getByRole('list', { name: 'Available rooms' });
// Scheduled rooms append "Scheduled" (with an icon) to the card heading
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const roomCard = (page, name) => roomList(page).getByRole('listitem')
  .filter({ has: page.getByRole('heading', { name: new RegExp(`^${escapeRe(name)}( (📅 )?Scheduled)?$`) }) });

async function openCreateDialog(page) {
  await openRoomsTab(page);
  await page.getByRole('button', { name: 'Create Room' }).click();
  return page.getByRole('dialog', { name: 'Create Focus Room' });
}

async function fillBasics(dialog, roomName, userName = 'Alice') {
  await dialog.getByRole('textbox', { name: 'Room Name *' }).fill(roomName);
  await dialog.getByRole('textbox', { name: 'Your Display Name *' }).fill(userName);
}

test('create room with category, length and capacity options', async ({ browser }) => {
  const { context, page } = await openApp(browser);
  try {
    const dialog = await openCreateDialog(page);
    const roomName = uniqueName('E2E Options Room');
    await fillBasics(dialog, roomName);

    const pick = async (group, option) => {
      const button = dialog.getByRole('group', { name: group }).getByRole('button', { name: option, exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
    };
    await pick('Room Category', 'Study');
    await pick('Session length', '15m');
    await pick('Max Participants', '5');
    const summary = dialog.getByRole('region', { name: 'Room Summary' });
    await expect(summary).toContainText(/Duration:?\s*15 minutes/);
    await expect(summary).toContainText(/Capacity:?\s*Up to 5 people/);
    await expect(summary).toContainText(roomName);
    await dialog.getByRole('combobox', { name: 'Room Music' }).click();
    await page.getByRole('option', { name: 'Nature - Ocean Waves' }).click();

    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { name: roomName, level: 2 })).toBeVisible();
    await expect(page.getByText(/^Host: Alice/)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Participants (1/5)' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('create dialog validates required fields and can be cancelled', async ({ browser }) => {
  const { context, page } = await openApp(browser);
  try {
    let dialog = await openCreateDialog(page);
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    // Required fields stop the submission
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Room Name *' })).toHaveJSProperty('validity.valid', false);

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: 'Create Room' }).click();
    dialog = page.getByRole('dialog', { name: 'Create Focus Room' });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  } finally {
    await context.close();
  }
});

test('a routine template can be used as the room timer', async ({ browser }) => {
  const { context, page } = await openApp(browser);
  try {
    const dialog = await openCreateDialog(page);
    const roomName = uniqueName('E2E Template Room');
    await fillBasics(dialog, roomName);
    await dialog.getByRole('group', { name: 'Session Timer' }).getByRole('button', { name: 'Available Timers' }).click();
    const summary = dialog.getByRole('region', { name: 'Room Summary' });
    await expect(summary).toContainText(/Timer:?\s*Not selected/);
    await dialog.getByRole('button', { name: /Pomodoro Focus productivity Composite Template/ }).click();
    await expect(summary).toContainText(/Timer:?\s*Pomodoro Focus/);
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { name: roomName, level: 2 })).toBeVisible();
    // Templates are multi-step sequences
    await expect(page.getByRole('button', { name: 'Start Sequence' })).toBeVisible();
    await expect(page.getByText('2 steps • 30 min total')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('rooms list search and category filter', async ({ browser }) => {
  const host = await openApp(browser);
  const viewer = await openApp(browser);
  try {
    const studyRoom = uniqueName('E2E Search Study');
    const dialog = await openCreateDialog(host.page);
    await fillBasics(dialog, studyRoom);
    await dialog.getByRole('group', { name: 'Room Category' }).getByRole('button', { name: 'Study', exact: true }).click();
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(host.page.getByRole('heading', { name: studyRoom, level: 2 })).toBeVisible();

    const { page } = viewer;
    await openRoomsTab(page);
    await expect(roomCard(page, studyRoom)).toBeVisible();

    const search = page.getByRole('searchbox', { name: 'Search rooms' });
    await search.fill(studyRoom);
    await expect(roomList(page).getByRole('listitem')).toHaveCount(1);
    await expect(page.getByRole('status').filter({ hasText: /rooms? found/ })).toHaveText('1 room found');
    await search.fill('no room has this name zzz');
    await expect(roomCard(page, studyRoom)).toHaveCount(0);
    await search.fill('');

    const categories = page.getByRole('group', { name: 'Filter rooms by category' });
    await categories.getByRole('button', { name: 'Fitness', exact: true }).click();
    await expect(categories.getByRole('button', { name: 'Fitness', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(roomCard(page, studyRoom)).toHaveCount(0);
    await categories.getByRole('button', { name: 'Study', exact: true }).click();
    await expect(roomCard(page, studyRoom)).toBeVisible();
  } finally {
    await host.context.close();
    await viewer.context.close();
  }
});

test('host renames the room in Room Settings and other users see it', async ({ browser }) => {
  const host = await openApp(browser);
  const guest = await openApp(browser);
  try {
    const roomName = uniqueName('E2E Settings Room');
    const dialog = await openCreateDialog(host.page);
    await fillBasics(dialog, roomName);
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(host.page.getByRole('heading', { name: roomName, level: 2 })).toBeVisible();

    await host.page.getByRole('button', { name: 'Room Settings' }).click();
    let settings = host.page.getByRole('dialog', { name: 'Room Settings' });
    await expect(settings.getByRole('textbox', { name: 'Room Name' })).toHaveValue(roomName);
    await settings.getByRole('textbox', { name: 'Room Name' }).fill('changed then cancelled');
    await settings.getByRole('button', { name: 'Cancel' }).click();
    await expect(settings).toBeHidden();
    await expect(host.page.getByRole('heading', { name: roomName, level: 2 })).toBeVisible();

    const renamed = `${roomName} Renamed`;
    await host.page.getByRole('button', { name: 'Room Settings' }).click();
    settings = host.page.getByRole('dialog', { name: 'Room Settings' });
    await settings.getByRole('textbox', { name: 'Room Name' }).fill(renamed);
    await settings.getByRole('spinbutton', { name: 'Empty-room removal delay (minutes)' }).fill('5');
    await settings.getByRole('button', { name: 'Save' }).click();
    await expect(settings).toBeHidden();
    await expect(host.page.getByRole('heading', { name: renamed, level: 2 })).toBeVisible();

    await openRoomsTab(guest.page);
    await expect(roomCard(guest.page, renamed)).toBeVisible();
  } finally {
    await host.context.close();
    await guest.context.close();
  }
});

test('chat messages are delivered to everyone in the room', async ({ browser }) => {
  const host = await openApp(browser);
  const guest = await openApp(browser);
  try {
    const roomName = uniqueName('E2E Chat Room');
    const dialog = await openCreateDialog(host.page);
    await fillBasics(dialog, roomName);
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(host.page.getByRole('heading', { name: roomName, level: 2 })).toBeVisible();

    await openRoomsTab(guest.page);
    await roomCard(guest.page, roomName).getByRole('button', { name: `Join: ${roomName}` }).click();
    await expect(participants(host.page, 2)).toBeVisible();

    const hostLog = host.page.getByRole('log', { name: 'Chat messages' });
    const guestLog = guest.page.getByRole('log', { name: 'Chat messages' });
    await expect(hostLog).toContainText('No messages yet');

    const send = host.page.getByRole('button', { name: 'Send message' });
    await host.page.getByRole('textbox', { name: 'Chat message' }).fill('Hello from the host');
    await send.click();
    await expect(host.page.getByRole('textbox', { name: 'Chat message' })).toHaveValue('');
    await expect(hostLog).toContainText('Hello from the host');
    await expect(guestLog).toContainText('Hello from the host');

    await guest.page.getByRole('textbox', { name: 'Chat message' }).fill('Hi host, Bob here');
    await guest.page.getByRole('textbox', { name: 'Chat message' }).press('Enter');
    await expect(hostLog).toContainText('Hi host, Bob here');
  } finally {
    await host.context.close();
    await guest.context.close();
  }
});

test('room list share button copies the room link', async ({ browser }) => {
  const host = await openApp(browser);
  const viewer = await openApp(browser);
  try {
    const roomName = uniqueName('E2E List Share');
    const dialog = await openCreateDialog(host.page);
    await fillBasics(dialog, roomName);
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(host.page.getByRole('heading', { name: roomName, level: 2 })).toBeVisible();

    const { page } = viewer;
    await viewer.context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openRoomsTab(page);
    await roomCard(page, roomName).getByRole('button', { name: `Share link to ${roomName}` }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/\?joinRoom=[\w-]+$/);
  } finally {
    await host.context.close();
    await viewer.context.close();
  }
});

test('scheduled room can be exported to a calendar file', async ({ browser }) => {
  const { context, page } = await openApp(browser);
  try {
    const dialog = await openCreateDialog(page);
    const roomName = uniqueName('E2E Scheduled Room');
    await fillBasics(dialog, roomName);
    await dialog.getByRole('button', { name: /Schedule for Later/ }).click();
    await expect(dialog.getByRole('button', { name: /Room Scheduled/ })).toHaveAttribute('aria-pressed', 'true');
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    await dialog.getByRole('textbox', { name: 'Date' }).fill(`${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`);
    await dialog.getByRole('textbox', { name: 'Time' }).fill('09:30');
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(dialog).toBeHidden();

    // A scheduled room stays on the list, not joinable until its start time
    const scheduled = roomCard(page, roomName);
    await expect(scheduled.getByRole('heading')).toHaveText(/Scheduled$/);
    await expect(scheduled).toContainText(/Available: .*9:30/);
    await expect(scheduled.getByRole('button', { name: `Not ready: ${roomName}` })).toBeDisabled();
    await scheduled.getByRole('button', { name: `Export ${roomName} to calendar` }).click();

    const exportDialog = page.getByRole('dialog', { name: `Export "${roomName}" to Calendar` });
    await expect(exportDialog).toContainText('Scheduled for:');
    await expect(exportDialog).toContainText(/Duration:?\s*25 minutes/);

    const downloadPromise = page.waitForEvent('download');
    await exportDialog.getByRole('button', { name: /^Download \.ics File/ }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.ics$/);
    const ics = await readFile(await download.path(), 'utf8');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain(roomName);
    expect(ics).toMatch(/DTSTART[^:]*:\d{8}T\d{6}/);

    // Each export action closes the dialog
    await expect(exportDialog).toBeHidden();
    await scheduled.getByRole('button', { name: `Export ${roomName} to calendar` }).click();
    // Keep the test offline: the Google Calendar tab is only checked for its URL
    await context.route('https://calendar.google.com/**', (route) => route.fulfill({ body: 'ok' }));
    const popupPromise = page.waitForEvent('popup');
    await exportDialog.getByRole('button', { name: /^Add to Google Calendar/ }).click();
    const popup = await popupPromise;
    expect(popup.url()).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?.*action=TEMPLATE/);
    expect(new URL(popup.url()).searchParams.get('text')).toBe(roomName);
    await popup.close();
  } finally {
    await context.close();
  }
});

test('host deletes the room and it disappears from the list', async ({ browser }) => {
  const host = await openApp(browser);
  const viewer = await openApp(browser);
  try {
    const roomName = uniqueName('E2E Delete Room');
    const dialog = await openCreateDialog(host.page);
    await fillBasics(dialog, roomName);
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(host.page.getByRole('heading', { name: roomName, level: 2 })).toBeVisible();

    await openRoomsTab(viewer.page);
    await expect(roomCard(viewer.page, roomName)).toBeVisible();
    // Only the creator sees a delete button
    await expect(roomCard(viewer.page, roomName).getByRole('button', { name: `Delete ${roomName}` })).toHaveCount(0);

    await host.page.getByRole('button', { name: 'Delete Room' }).click();
    await expect(toasts(host.page)).toContainText('Room deleted');
    await expect(host.page.getByRole('heading', { name: 'Focus Rooms' })).toBeVisible();
    await expect(roomCard(host.page, roomName)).toHaveCount(0);

    // The rooms list only refreshes on load (see the live-update test below)
    await openRoomsTab(viewer.page);
    await expect(roomList(viewer.page)).toBeVisible();
    await expect(roomCard(viewer.page, roomName)).toHaveCount(0);
  } finally {
    await host.context.close();
    await viewer.context.close();
  }
});

test('host can delete their room from the list without entering it', async ({ browser }) => {
  const { context, page } = await openApp(browser);
  try {
    const roomName = uniqueName('E2E List Delete');
    const dialog = await openCreateDialog(page);
    await fillBasics(dialog, roomName);
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(page.getByRole('heading', { name: roomName, level: 2 })).toBeVisible();
    await page.getByRole('button', { name: 'Leave Room' }).click();
    await expect(page.getByRole('heading', { name: 'Focus Rooms' })).toBeVisible();
    // Leaving drops the room from the local list until the next load
    await openRoomsTab(page);

    await roomCard(page, roomName).getByRole('button', { name: `Delete ${roomName}` }).click();
    await expect(toasts(page)).toContainText('Room deleted');
    await openRoomsTab(page);
    await expect(roomList(page)).toBeVisible();
    await expect(roomCard(page, roomName)).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('deleting a room from the list removes its card immediately', async ({ browser }) => {
  // Known bug: deleteRoom does not update local state, and rooms the user has left are not
  // subscribed to, so the card stays after the "Room deleted" toast until a reload
  test.fail();
  const { context, page } = await openApp(browser);
  try {
    const roomName = uniqueName('E2E Instant Delete');
    const dialog = await openCreateDialog(page);
    await fillBasics(dialog, roomName);
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(page.getByRole('heading', { name: roomName, level: 2 })).toBeVisible();
    await page.getByRole('button', { name: 'Leave Room' }).click();
    await openRoomsTab(page);

    await roomCard(page, roomName).getByRole('button', { name: `Delete ${roomName}` }).click();
    await expect(toasts(page)).toContainText('Room deleted');
    await expect(roomCard(page, roomName)).toHaveCount(0, { timeout: 5000 });
  } finally {
    await context.close();
  }
});

test('rooms list updates live when other users create or delete rooms', async ({ browser }) => {
  // Known bug: the list is fetched once on mount ("rooms update via subscriptions" per the code
  // comment), but rooms created or deleted by other users only show up after a reload
  test.fail();
  const host = await openApp(browser);
  const viewer = await openApp(browser);
  try {
    await openRoomsTab(viewer.page);
    await expect(roomList(viewer.page)).toBeVisible();

    const roomName = uniqueName('E2E Live List');
    const dialog = await openCreateDialog(host.page);
    await fillBasics(dialog, roomName);
    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(host.page.getByRole('heading', { name: roomName, level: 2 })).toBeVisible();
    await expect(roomCard(viewer.page, roomName)).toBeVisible({ timeout: 8000 });

    await host.page.getByRole('button', { name: 'Delete Room' }).click();
    await expect(roomCard(viewer.page, roomName)).toHaveCount(0, { timeout: 8000 });
  } finally {
    await host.context.close();
    await viewer.context.close();
  }
});
