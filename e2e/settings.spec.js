import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openHome, openSettingsView, openMainTab, activeTimer, toasts } from './helpers';

// Functional coverage of the Settings dialog: design, themes, visualizations, backgrounds,
// scenes, sound, break reminders, data backup, plus clean mode and fullscreen.

const settingsMenu = (page) => page.getByRole('dialog', { name: 'Settings' });
const storage = (page, key) => page.evaluate((k) => window.localStorage.getItem(k), key);
const htmlAttr = (page, name) => page.locator('html').getAttribute(name);

// Picking a theme or opening a theme sub-dialog closes the Settings menu, so reopen it when needed
async function ensureThemesView(page) {
  const menu = settingsMenu(page);
  if (await menu.isVisible()) return menu;
  return openSettingsView(page, 'Themes');
}

async function closeSettings(page) {
  await page.keyboard.press('Escape');
  await expect(settingsMenu(page)).toBeHidden();
}

test('Settings icon toggles the panel without reopening on a second click', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Settings', exact: true });
  const menu = settingsMenu(page);

  await trigger.dblclick();
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await menu.getByRole('button', { name: 'Design', exact: true }).click();
  await expect(menu.getByRole('button', { name: 'Back', exact: true })).toBeVisible();

  await trigger.click();
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(menu.getByRole('button', { name: 'Design', exact: true })).toBeVisible();
  await page.getByRole('heading', { level: 1 }).click();
  await expect(menu).toBeHidden();
});

test('design options apply to the page, persist across reload and reset', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    let menu = await openSettingsView(page, 'Design');
    const group = (name) => menu.getByRole('region', { name });
    const choose = async (region, option) => {
      const chip = group(region).getByRole('button', { name: option, exact: true });
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'true');
    };

    await choose('Background', 'Plain');
    await expect.poll(() => htmlAttr(page, 'data-ff-ambience')).toBe('none');
    await choose('Sections', 'Outlined');
    await expect.poll(() => htmlAttr(page, 'data-ff-surface')).toBe('outlined');
    await choose('Shape', 'Square');
    await expect.poll(() => htmlAttr(page, 'data-ff-shape')).toBe('square');
    await choose('Phone navigation', 'Bottom');
    await expect.poll(() => htmlAttr(page, 'data-ff-nav')).toBe('bottom');
    await choose('Spacing', 'Compact');
    await choose('Timer font', 'Mono');

    const accent = group('Accent').getByRole('button', { name: 'Accent #fda4af' });
    await accent.click();
    await expect(accent).toHaveAttribute('aria-pressed', 'true');

    await closeSettings(page);
    await page.reload();
    await expect.poll(() => htmlAttr(page, 'data-ff-shape')).toBe('square');
    await expect.poll(() => htmlAttr(page, 'data-ff-ambience')).toBe('none');

    menu = await openSettingsView(page, 'Design');
    await expect(group('Spacing').getByRole('button', { name: 'Compact' })).toHaveAttribute('aria-pressed', 'true');
    await expect(group('Timer font').getByRole('button', { name: 'Mono' })).toHaveAttribute('aria-pressed', 'true');
    await expect(group('Accent').getByRole('button', { name: 'Accent #fda4af' })).toHaveAttribute('aria-pressed', 'true');

    await menu.getByRole('button', { name: 'Reset design' }).click();
    await expect(group('Shape').getByRole('button', { name: 'Square' })).toHaveAttribute('aria-pressed', 'false');
    await expect(group('Timer font').getByRole('button', { name: 'Mono' })).toHaveAttribute('aria-pressed', 'false');
    await expect(group('Accent').getByRole('button', { name: 'Accent #fda4af' })).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => htmlAttr(page, 'data-ff-shape')).not.toBe('square');

  } finally {
    await context.close();
  }
});

test('style presets change several design options at once', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    const menu = await openSettingsView(page, 'Design');
    const before = await page.evaluate(() => localStorage.getItem('designSpec'));
    const presets = menu.getByRole('region', { name: 'Style' }).getByRole('button');
    expect(await presets.count()).toBeGreaterThan(1);
    // The last preset differs from the default look
    await presets.last().click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('designSpec'))).not.toBe(before);
  } finally {
    await context.close();
  }
});

test('switching themes moves the checkmark and persists', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    let menu = await openSettingsView(page, 'Themes');
    await expect(menu.getByRole('button', { name: /✓$/ })).toHaveCount(1);
    await menu.getByRole('button', { name: 'Ocean', exact: true }).click();
    await expect(menu).toBeHidden();
    menu = await ensureThemesView(page);
    await expect(menu.getByRole('button', { name: 'Ocean ✓' })).toBeVisible();
    await expect(menu.getByRole('button', { name: /✓$/ })).toHaveCount(1);

    await closeSettings(page);
    await page.reload();
    menu = await openSettingsView(page, 'Themes');
    await expect(menu.getByRole('button', { name: 'Ocean ✓' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('create, apply and edit a custom theme', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    let menu = await openSettingsView(page, 'Themes');
    await menu.getByRole('button', { name: 'Create New Theme' }).click();
    let editor = page.getByRole('dialog', { name: /Create Custom Theme/ });
    await expect(editor).toBeVisible();
    const save = editor.getByRole('button', { name: 'Save Theme' });
    await expect(save).toBeDisabled();
    await editor.getByPlaceholder('Enter theme name...').fill('E2E Theme');
    await editor.getByRole('textbox', { name: 'Accent colour hex value' }).fill('#ff00aa');
    await save.click();
    await expect(editor).toBeHidden();
    await expect(toasts(page)).toContainText('Custom theme saved!');

    // A duplicate name is rejected
    menu = await ensureThemesView(page);
    await menu.getByRole('button', { name: 'Create New Theme' }).click();
    editor = page.getByRole('dialog', { name: /Create Custom Theme/ });
    await editor.getByPlaceholder('Enter theme name...').fill('e2e theme');
    await editor.getByRole('button', { name: 'Save Theme' }).click();
    await expect(toasts(page)).toContainText('Theme name already exists');
    await editor.getByRole('button', { name: 'Cancel' }).click();
    await expect(editor).toBeHidden();

    menu = await ensureThemesView(page);
    await menu.getByRole('button', { name: 'E2E Theme', exact: true }).click();
    menu = await ensureThemesView(page);
    await expect(menu.getByRole('button', { name: 'E2E Theme ✓' })).toBeVisible();

    await menu.getByRole('button', { name: 'Edit Current Theme' }).click();
    editor = page.getByRole('dialog', { name: /Edit Theme/ });
    await editor.getByPlaceholder('Enter theme name...').fill('E2E Theme Renamed');
    await editor.getByRole('button', { name: 'Update Theme' }).click();
    await expect(toasts(page)).toContainText('Theme updated!');
    menu = await ensureThemesView(page);
    await expect(menu.getByRole('button', { name: 'E2E Theme Renamed ✓' })).toBeVisible();

    const stored = JSON.parse(await storage(page, 'customThemes'));
    expect(stored).toEqual([expect.objectContaining({ name: 'E2E Theme Renamed' })]);
  } finally {
    await context.close();
  }
});

test('Edit Current Theme prefills the editor with the theme being edited', async ({ browser }) => {
  // Known bug: the editor keeps whatever draft was last typed (or the blank default) instead of
  // loading the current theme's name and colours
  test.fail();
  const { context, page } = await openHome(browser);
  try {
    let menu = await openSettingsView(page, 'Themes');
    await menu.getByRole('button', { name: 'Create New Theme' }).click();
    const create = page.getByRole('dialog', { name: /Create Custom Theme/ });
    await create.getByPlaceholder('Enter theme name...').fill('E2E Prefill');
    await create.getByRole('textbox', { name: 'Accent colour hex value' }).fill('#ff00aa');
    await create.getByRole('button', { name: 'Save Theme' }).click();
    await expect(create).toBeHidden();

    menu = await ensureThemesView(page);
    await menu.getByRole('button', { name: 'E2E Prefill', exact: true }).click();
    menu = await ensureThemesView(page);
    await menu.getByRole('button', { name: 'Edit Current Theme' }).click();
    const editor = page.getByRole('dialog', { name: /Edit Theme/ });
    await expect(editor.getByPlaceholder('Enter theme name...')).toHaveValue('E2E Prefill', { timeout: 3000 });
    await expect(editor.getByRole('textbox', { name: 'Accent colour hex value' })).toHaveValue('#ff00aa', { timeout: 3000 });
  } finally {
    await context.close();
  }
});

test('Delete Current Theme asks for confirmation', async ({ browser }) => {
  // Known bug: the toolbar button's click handler is an empty stub, so nothing happens
  test.fail();
  const { context, page } = await openHome(browser);
  try {
    const menu = await openSettingsView(page, 'Themes');
    await menu.getByRole('button', { name: 'Delete Current Theme' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Delete Theme?' })).toBeVisible({ timeout: 3000 });
  } finally {
    await context.close();
  }
});

test('theme opacity and border radius dialogs apply presets', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    let menu = await openSettingsView(page, 'Themes');

    await menu.getByRole('button', { name: 'Adjust Theme Opacity' }).click();
    const opacity = page.getByRole('dialog', { name: 'Theme Opacity' });
    await opacity.getByRole('group', { name: 'Opacity presets' }).getByRole('button', { name: 'Medium' }).click();
    await expect(opacity.getByRole('button', { name: 'Medium' })).toHaveAttribute('aria-pressed', 'true');
    await expect(opacity.getByRole('slider', { name: 'Theme opacity' })).not.toHaveValue('100');
    await expect.poll(() => storage(page, 'themeOpacity')).not.toBe('1');
    await opacity.getByRole('button', { name: 'Close' }).click();
    await expect(opacity).toBeHidden();

    menu = await ensureThemesView(page);
    await menu.getByRole('button', { name: 'Adjust Border Radius' }).click();
    const radius = page.getByRole('dialog', { name: 'Border Radius' });
    const slider = radius.getByRole('slider', { name: 'Border radius' });
    await radius.getByRole('button', { name: 'Sharp' }).click();
    const sharp = Number(await slider.inputValue());
    await radius.getByRole('button', { name: 'Rounded' }).click();
    await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(sharp);
    await expect.poll(() => storage(page, 'customBorderRadius')).toBe(await slider.inputValue());
    await radius.getByRole('button', { name: 'Close' }).click();
    await expect(radius).toBeHidden();
  } finally {
    await context.close();
  }
});

test('timer visualization choice changes the running timer display', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    const menu = await openSettingsView(page, 'Timer Visualization');
    await menu.getByRole('button', { name: 'Minimalist' }).click();
    await expect.poll(() => storage(page, 'timerVisualization')).toBe('minimal');
    await closeSettings(page);

    await openMainTab(page, 'Timer');
    await page.getByRole('button', { name: '1m', exact: true }).click();
    await page.getByRole('button', { name: 'Start timer' }).click();
    await expect(activeTimer(page)).toBeVisible();
    await expect(activeTimer(page).locator('.ff-ring')).toHaveCount(0);
    await activeTimer(page).getByRole('button', { name: 'Stop timer' }).click();
    await expect(activeTimer(page)).toBeHidden();

    await openSettingsView(page, 'Timer Visualization');
    await settingsMenu(page).getByRole('button', { name: 'Classic Digital' }).click();
    await expect.poll(() => storage(page, 'timerVisualization')).toBe('default');
    await closeSettings(page);
    await openMainTab(page, 'Timer');
    await page.getByRole('button', { name: '1m', exact: true }).click();
    await page.getByRole('button', { name: 'Start timer' }).click();
    await expect(activeTimer(page).locator('.ff-ring')).toBeVisible();
    await activeTimer(page).getByRole('button', { name: 'Stop timer' }).click();
  } finally {
    await context.close();
  }
});

test('background image selection persists across reload', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    let menu = await openSettingsView(page, 'Background Images');
    await expect(menu.getByRole('tab', { name: 'Images' })).toHaveAttribute('aria-selected', 'true');
    const choices = menu.getByRole('group', { name: 'Background image choices' });
    await expect(choices.getByRole('button', { name: 'No background image' })).toHaveAttribute('aria-pressed', 'true');
    const ocean = choices.getByRole('button', { name: /^Ocean Waves/ });
    await ocean.click();
    await expect(ocean).toHaveAttribute('aria-pressed', 'true');
    await expect(choices.getByRole('button', { name: 'No background image' })).toHaveAttribute('aria-pressed', 'false');

    for (const tab of ['Slides', 'Video', 'Images']) {
      await menu.getByRole('tab', { name: tab }).click();
      await expect(menu.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
    }

    await closeSettings(page);
    await page.reload();
    menu = await openSettingsView(page, 'Background Images');
    await expect(menu.getByRole('group', { name: 'Background image choices' }).getByRole('button', { name: /^Ocean Waves/ }))
      .toHaveAttribute('aria-pressed', 'true');
  } finally {
    await context.close();
  }
});

test('scenes can be searched, filtered, selected and favourited', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    let menu = await openSettingsView(page, 'Scenes');
    const directions = menu.getByRole('group', { name: 'Scene art directions' });
    await directions.getByRole('button', { name: 'Filter scenes by Stage' }).click();
    await expect(menu.getByRole('button', { name: /^Lanterns Stage/ })).toBeVisible();
    await expect(menu.getByRole('button', { name: /^Rain Cinematic/ })).toHaveCount(0);
    await directions.getByRole('button', { name: 'Filter scenes by All' }).click();

    await menu.getByRole('textbox', { name: 'Search scenes' }).fill('fireplace');
    await expect(menu.getByRole('button', { name: /^Fireplace Cinematic/ })).toBeVisible();
    await expect(menu.getByRole('button', { name: /^Winter Calm/ })).toHaveCount(0);

    await menu.getByRole('button', { name: /^Fireplace Cinematic/ }).click();
    await expect(menu.getByRole('button', { name: /^Fireplace Cinematic.*✓$/ })).toBeVisible();
    await menu.getByRole('button', { name: 'Add Fireplace to favorite scenes' }).click();
    await expect.poll(() => storage(page, 'weatherEffectFavorites')).toContain('fireplace');

    await closeSettings(page);
    await page.reload();
    menu = await openSettingsView(page, 'Scenes');
    await expect(menu.getByRole('button', { name: /^Fireplace Cinematic.*✓$/ })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('alarm volume and ambience selection persist', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    let menu = await openSettingsView(page, 'Sound Settings');
    const volume = menu.getByRole('slider', { name: 'Alarm Volume' });
    await expect(volume).toHaveValue('0.5');
    await volume.fill('0.8');
    await expect.poll(() => storage(page, 'alarmVolume')).toBe('0.8');

    const sources = menu.getByRole('group', { name: 'Music & Ambient Sources' });
    const rain = sources.getByRole('button', { name: 'Rain Sound', exact: true });
    await rain.click();
    await expect(rain).toHaveAttribute('aria-pressed', 'true');
    await expect(sources.getByRole('button', { name: 'None', exact: true })).toHaveAttribute('aria-pressed', 'false');

    await closeSettings(page);
    await page.reload();
    menu = await openSettingsView(page, 'Sound Settings');
    await expect(menu.getByRole('slider', { name: 'Alarm Volume' })).toHaveValue('0.8');
    await expect(menu.getByRole('group', { name: 'Music & Ambient Sources' }).getByRole('button', { name: 'Rain Sound', exact: true }))
      .toHaveAttribute('aria-pressed', 'true');
  } finally {
    await context.close();
  }
});

test('break reminders can be enabled and individually configured', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    let menu = await openSettingsView(page, 'Break Reminders');
    const master = menu.getByRole('switch', { name: 'Break Reminders' });
    await expect(master).not.toBeChecked();
    await master.click();
    await expect(master).toBeChecked();

    const hydration = menu.getByRole('switch', { name: 'Hydration Reminder reminder' });
    await expect(hydration).toBeChecked();
    await hydration.click();
    await expect(hydration).not.toBeChecked();
    await menu.getByRole('slider', { name: 'Posture Reset reminder interval' }).fill('35');

    await closeSettings(page);
    await page.reload();
    menu = await openSettingsView(page, 'Break Reminders');
    await expect(menu.getByRole('switch', { name: 'Break Reminders' })).toBeChecked();
    await expect(menu.getByRole('switch', { name: 'Hydration Reminder reminder' })).not.toBeChecked();
    await expect(menu.getByRole('slider', { name: 'Posture Reset reminder interval' })).toHaveValue('35');
  } finally {
    await context.close();
  }
});

test('export settings downloads the stored data and import restores it', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await page.evaluate(() => localStorage.setItem('repeatEnabled', 'true'));
    let menu = await openSettingsView(page, 'Timer Visualization');
    await menu.getByRole('button', { name: 'Card Stack' }).click();
    await expect.poll(() => storage(page, 'timerVisualization')).toBe('cardStack');
    await menu.getByRole('button', { name: 'Back', exact: true }).click();
    await menu.getByRole('button', { name: 'Data & Backup', exact: true }).click();

    const downloadPromise = page.waitForEvent('download');
    await menu.getByRole('button', { name: /^Export Settings/ }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('timer-app-settings.json');
    const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
    expect(exported).toMatchObject({ timerVisualization: 'cardStack', repeatEnabled: true });

    // Start from a clean slate and import the file back
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    menu = await openSettingsView(page, 'Data & Backup');
    const chooserPromise = page.waitForEvent('filechooser');
    await menu.getByRole('button', { name: /^Import Settings/ }).click();
    const chooser = await chooserPromise;
    await Promise.all([
      page.waitForEvent('load'),
      chooser.setFiles({ name: 'settings.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) }),
    ]);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await storage(page, 'repeatEnabled')).toBe('true');
  } finally {
    await context.close();
  }
});

test('plain-string settings survive an export/import round trip', async ({ browser }) => {
  // Known bug: export JSON-parses values but import always JSON.stringify()s them, so a stored
  // string such as timerVisualization=cardStack comes back as "\"cardStack\""
  test.fail();
  const { context, page } = await openHome(browser);
  try {
    await page.evaluate(() => localStorage.setItem('timerVisualization', 'cardStack'));
    const menu = await openSettingsView(page, 'Data & Backup');
    const downloadPromise = page.waitForEvent('download');
    await menu.getByRole('button', { name: /^Export Settings/ }).click();
    const exported = await readFile(await (await downloadPromise).path());

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    const chooserPromise = page.waitForEvent('filechooser');
    await (await openSettingsView(page, 'Data & Backup')).getByRole('button', { name: /^Import Settings/ }).click();
    await Promise.all([
      page.waitForEvent('load'),
      (await chooserPromise).setFiles({ name: 'settings.json', mimeType: 'application/json', buffer: exported }),
    ]);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await storage(page, 'timerVisualization')).toBe('cardStack');
  } finally {
    await context.close();
  }
});

test('importing an invalid file shows an error', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    const menu = await openSettingsView(page, 'Data & Backup');
    const chooserPromise = page.waitForEvent('filechooser');
    await menu.getByRole('button', { name: /^Import Settings/ }).click();
    await (await chooserPromise).setFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('not json') });
    const alert = page.getByRole('alertdialog', { name: 'Import Failed' });
    await expect(alert).toContainText('Invalid settings file');
  } finally {
    await context.close();
  }
});

test('clear all data asks for confirmation and wipes local storage', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await page.evaluate(() => localStorage.setItem('e2e-marker', 'keep-me'));
    let menu = await openSettingsView(page, 'Data & Backup');
    await menu.getByRole('button', { name: /^Clear All Data/ }).click();
    let confirm = page.getByRole('dialog', { name: 'Clear Settings' });
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirm).toBeHidden();
    expect(await storage(page, 'e2e-marker')).toBe('keep-me');

    menu = settingsMenu(page);
    if (!(await menu.isVisible())) menu = await openSettingsView(page, 'Data & Backup');
    await menu.getByRole('button', { name: /^Clear All Data/ }).click();
    confirm = page.getByRole('dialog', { name: 'Clear Settings' });
    await Promise.all([page.waitForEvent('load'), confirm.getByRole('button', { name: 'Yes' }).click()]);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await storage(page, 'e2e-marker')).toBeNull();
  } finally {
    await context.close();
  }
});

test('clean mode hides the main content and can be turned off', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    const clean = page.getByRole('button', { name: 'Clean mode' });
    await clean.click();
    await expect(clean).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('navigation', { name: 'Main sections' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Settings', exact: true })).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('button', { name: 'Clean mode' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Clean mode' }).click();
    await expect(page.getByRole('navigation', { name: 'Main sections' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('Enter Fullscreen toggles browser fullscreen', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await settingsMenu(page).getByRole('button', { name: 'Enter Fullscreen' }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await page.evaluate(() => document.exitFullscreen());
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  } finally {
    await context.close();
  }
});
