// Screenshots for the Medium article about Focus & Fit, written to docs/article/images/.
//
// Runs against the Firebase emulators (Java 21 required), from the repo root:
//   firebase emulators:exec --only database,auth --project demo-timerapp --config firebase.e2e.json \
//     'npx playwright test -c scripts/article/playwright.config.mjs'
//
// Desktop shots default to 1440x900 at deviceScaleFactor 2; mobile shots use the iPhone 13 descriptor.
import { test, expect, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { STORAGE_KEYS } from '../../src/utils/constants.js';
import {
  SHORT_TIMER,
  openMainTab,
  openTimerType,
  openSettingsView,
  openRoomsTab,
  participants,
  copyShareLink,
  activeTimer,
  waitForAnimationsToSettle,
} from '../../e2e/helpers.js';

const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/article/images');
const DARK_THEME = 'Dusk';
const LIGHT_THEME = 'Mist';
const ROOM_NAME = 'Deep Work Sprint';
const { defaultBrowserType, ...IPHONE_13 } = devices['iPhone 13'];
const MAX_BYTES = 1.5 * 1024 * 1024;

// Pin the local time to mid-afternoon so time-of-day achievements (Early Bird / Night Owl) don't vary
function afternoonTimezone() {
  const offset = ((14 - new Date().getUTCHours() + 36) % 24) - 12;
  if (offset === 0) return 'Etc/GMT';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}

// Same setup as openApp() in e2e/helpers.js, plus viewport/device options and a fixed time zone
async function openContext(browser, { themeName = DARK_THEME, seedTimer = false, device } = {}) {
  const context = await browser.newContext({
    ...(device ?? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }),
    timezoneId: afternoonTimezone(),
  });
  await context.addInitScript(([key, name, timer]) => {
    window.localStorage.setItem(key, name);
    if (timer) window.localStorage.setItem('customTimers', JSON.stringify([timer]));
  }, [STORAGE_KEYS.SELECTED_THEME_NAME, themeName, seedTimer ? SHORT_TIMER : null]);
  const page = await context.newPage();
  return { context, page };
}

async function goHome(page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

// Let fonts, images and finite animations settle and toasts disappear before capturing
async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  // A running timer keeps restarting its transitions, so don't wait forever
  await Promise.race([waitForAnimationsToSettle(page), page.waitForTimeout(3000)]);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
}

async function hideToasts(page) {
  await page.addStyleTag({ content: '[role="status"][aria-label="Notifications"] { visibility: hidden !important; }' });
}

async function shot(page, name) {
  await hideToasts(page);
  await settle(page);
  const options = { animations: 'disabled', caret: 'hide' };
  let image = await page.screenshot(options);
  // Keep article images small: fall back to CSS pixels if the high-DPI capture is too heavy
  if (image.length > MAX_BYTES) image = await page.screenshot({ ...options, scale: 'css' });
  await writeFile(path.join(OUT_DIR, name), image);
}

test('01 home', async ({ browser }) => {
  const { context, page } = await openContext(browser);
  try {
    await goHome(page);
    await shot(page, '01-home.png');
  } finally {
    await context.close();
  }
});

test('02 countdown running', async ({ browser }) => {
  const { context, page } = await openContext(browser);
  try {
    await goHome(page);
    await openMainTab(page, 'Timer');
    await page.getByRole('group', { name: 'Quick presets' }).getByRole('button', { name: '25m', exact: true }).click();
    await expect(activeTimer(page).getByText(/^24:5\d$/).first()).toBeVisible();
    await page.waitForTimeout(3000);
    await shot(page, '02-countdown-running.png');
  } finally {
    await context.close();
  }
});

test('03 interval running', async ({ browser }) => {
  const { context, page } = await openContext(browser);
  try {
    await goHome(page);
    await openTimerType(page, 'Interval');
    await page.getByRole('spinbutton', { name: 'Work (sec)' }).fill('40');
    await page.getByRole('spinbutton', { name: 'Rest (sec)' }).fill('20');
    await page.getByRole('spinbutton', { name: 'Rounds' }).fill('8');
    await page.getByRole('button', { name: 'Start Interval' }).click();
    await expect(activeTimer(page).getByText('Round 1 of 8')).toBeVisible();
    await page.waitForTimeout(4000);
    await shot(page, '03-interval-running.png');
  } finally {
    await context.close();
  }
});

test('04 routine templates', async ({ browser }) => {
  const { context, page } = await openContext(browser);
  try {
    await goHome(page);
    await openMainTab(page, 'Routines');
    const templates = page.getByRole('button', { name: 'Template Routines', exact: true });
    await templates.click();
    await expect(templates).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('status').filter({ hasText: /routines? found/ })).toHaveText(/^[1-9]\d* routines? found$/);
    await shot(page, '04-routines-templates.png');
  } finally {
    await context.close();
  }
});

test('08 settings themes (light theme)', async ({ browser }) => {
  const { context, page } = await openContext(browser, { themeName: LIGHT_THEME });
  try {
    await goHome(page);
    await openSettingsView(page, 'Themes');
    await shot(page, '08-settings-themes.png');
  } finally {
    await context.close();
  }
});

test('09 scenes', async ({ browser }) => {
  const { context, page } = await openContext(browser);
  try {
    await goHome(page);
    const menu = await openSettingsView(page, 'Scenes');
    await menu.getByRole('button', { name: /^Rain Cinematic/ }).first().click();
    await expect(menu.getByRole('button', { name: /^Rain Cinematic.*✓$/ }).first()).toBeVisible();
    await page.waitForTimeout(1500);
    await shot(page, '09-scenes.png');
  } finally {
    await context.close();
  }
});

test('10 achievements', async ({ browser }) => {
  const { context, page } = await openContext(browser);
  try {
    await goHome(page);
    // Finish one short timer so the panel shows an unlocked achievement
    await openMainTab(page, 'Timer');
    await page.getByRole('spinbutton', { name: 'Hours' }).fill('0');
    await page.getByRole('spinbutton', { name: 'Minutes' }).fill('0');
    await page.getByRole('spinbutton', { name: 'Seconds' }).fill('2');
    await page.getByRole('button', { name: 'Start timer' }).click();
    const celebration = page.getByRole('dialog', { name: 'Well Done!' });
    await expect(celebration).toBeVisible({ timeout: 15_000 });
    await celebration.getByRole('button', { name: 'Done' }).click();
    await expect(celebration).toBeHidden();

    await page.getByRole('button', { name: 'Achievements', exact: true }).click();
    const panel = page.getByRole('region', { name: 'Achievements' });
    await expect(panel.getByRole('heading', { name: 'First Steps (unlocked)' })).toBeVisible();
    await expect(page.getByText(/Achievement Unlocked/i)).toHaveCount(0, { timeout: 20_000 });
    await shot(page, '10-achievements-stats.png');
  } finally {
    await context.close();
  }
});

test('11 mobile home', async ({ browser }) => {
  const { context, page } = await openContext(browser, { device: IPHONE_13 });
  try {
    await goHome(page);
    await shot(page, '11-mobile-home.png');
  } finally {
    await context.close();
  }
});

test('13 mobile timer', async ({ browser }) => {
  const { context, page } = await openContext(browser, { device: IPHONE_13 });
  try {
    await goHome(page);
    await openMainTab(page, 'Timer');
    await expect(page.getByRole('group', { name: 'Quick presets' })).toBeVisible();
    await shot(page, '13-mobile-timer.png');
  } finally {
    await context.close();
  }
});

test('14 mobile Settings and themes', async ({ browser }) => {
  const { context, page } = await openContext(browser, { device: IPHONE_13, themeName: LIGHT_THEME });
  try {
    await goHome(page);
    const settings = await openSettingsView(page, 'Themes');
    await expect(settings.getByRole('button', { name: 'Close Settings', exact: true })).toBeInViewport({ ratio: 1 });
    await shot(page, '14-mobile-settings.png');
  } finally {
    await context.close();
  }
});

test('15 AI assistant sets a theme and starts a timer', async ({ browser }) => {
  const { context, page } = await openContext(browser, {
    device: { viewport: { width: 800, height: 930 }, deviceScaleFactor: 2 },
  });
  const prompt = 'Switch to Ocean and start a 25-minute focus timer.';
  const reply = 'Switched to **Ocean** and started a **25-minute focus timer**.';
  const tools = [
    { id: 'theme', name: 'set_theme', args: { name: 'Ocean' }, result: { ok: true, theme: 'Ocean' } },
    { id: 'timer', name: 'start_timer', args: { minutes: 25 }, result: { ok: true, seconds: 1500 } },
  ];

  try {
    // Stub only the model endpoint. The chat and tool actions run through the real app.
    await context.addInitScript(() => {
      localStorage.setItem('assistantSettings', JSON.stringify({
        enabled: true,
        baseUrls: { openai: `${location.origin}/_article-assistant` },
      }));
      localStorage.setItem('assistantApiKeys', JSON.stringify({ openai: 'article-demo' }));
    });
    await context.route('**/_article-assistant/chat/completions', async (route) => {
      const { messages } = route.request().postDataJSON();
      const last = messages.at(-1);
      let message;
      if (last.role === 'user') {
        expect(last.content).toBe(prompt);
        message = {
          role: 'assistant',
          content: null,
          tool_calls: tools.map(({ id, name, args }) => ({
            id,
            type: 'function',
            function: { name, arguments: JSON.stringify(args) },
          })),
        };
      } else {
        expect(messages.filter(({ role }) => role === 'tool').map(({ tool_call_id, content }) => ({
          id: tool_call_id, result: JSON.parse(content),
        }))).toEqual(tools.map(({ id, result }) => ({ id, result })));
        message = { role: 'assistant', content: reply };
      }
      await route.fulfill({ json: { choices: [{ message }] } });
    });

    await goHome(page);
    await page.getByRole('button', { name: 'Open AI assistant' }).click();
    const assistant = page.getByRole('dialog', { name: 'AI assistant' });
    const input = assistant.getByRole('textbox', { name: 'Message the assistant' });
    await input.fill(prompt);
    await assistant.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(assistant.getByText(reply.replaceAll('**', ''), { exact: true })).toBeVisible();
    await expect(activeTimer(page).getByRole('button', { name: 'Pause timer' })).toBeVisible();
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), STORAGE_KEYS.SELECTED_THEME_NAME)).toBe('Ocean');
    await shot(page, '15-ai-assistant.png');
  } finally {
    await context.close();
  }
});

// Runs last so the room it creates doesn't show up in the other screenshots
test('05-07, 12 focus room with two members, guest view and mobile', async ({ browser }) => {
  const alice = await openContext(browser, { seedTimer: true });
  const bob = await openContext(browser);
  const mobile = await openContext(browser, { device: IPHONE_13 });
  try {
    // 05: the create dialog, filled in
    const { page } = alice;
    await openRoomsTab(page);
    await page.getByRole('button', { name: 'Create Room' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Focus Room' });
    await dialog.getByRole('textbox', { name: 'Room Name *' }).fill(ROOM_NAME);
    await dialog.getByRole('textbox', { name: 'Your Display Name *' }).fill('Alice');
    for (const [group, option] of [['Room Category', 'Work'], ['Session length', '25m'], ['Max Participants', '5']]) {
      const button = dialog.getByRole('group', { name: group }).getByRole('button', { name: option, exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
    }
    await dialog.getByRole('textbox', { name: 'Room Name *' }).blur();
    await dialog.evaluate((el) => {
      for (const node of [el, ...el.querySelectorAll('*')]) node.scrollTop = 0;
    });
    await shot(page, '05-create-room.png');

    await dialog.getByRole('button', { name: 'Create Room', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { name: ROOM_NAME, level: 2 })).toBeVisible();
    const link = await copyShareLink(page);

    // Bob joins through the share link
    await bob.page.goto(link);
    await expect(bob.page.getByRole('heading', { name: ROOM_NAME })).toBeVisible();
    await expect(participants(page, 2)).toBeVisible();
    await expect(participants(bob.page, 2)).toBeVisible();

    await page.getByRole('button', { name: 'Start Timer' }).click();
    for (const p of [page, bob.page]) await expect(p.getByText('Time Remaining')).toBeVisible();

    const say = async (p, text) => {
      const box = p.getByRole('textbox', { name: 'Chat message' });
      await box.fill(text);
      await box.press('Enter');
      await expect(page.getByRole('log', { name: 'Chat messages' })).toContainText(text);
    };
    await say(page, 'Starting the 25-minute block');
    await say(bob.page, 'Same here, see you at the break');
    await expect(bob.page.getByRole('log', { name: 'Chat messages' })).toContainText('Same here, see you at the break');
    await page.waitForTimeout(3000);

    await shot(page, '06-room-two-members.png');
    await shot(bob.page, '07-room-guest-view.png');

    // 12: a third member joins on a phone
    await mobile.page.goto(link);
    await expect(mobile.page.getByRole('heading', { name: ROOM_NAME })).toBeVisible();
    await expect(mobile.page.getByText('Time Remaining')).toBeVisible();
    await shot(mobile.page, '12-mobile-room.png');
  } finally {
    await alice.context.close();
    await bob.context.close();
    await mobile.context.close();
  }
});
