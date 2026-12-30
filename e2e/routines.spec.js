import { test, expect } from '@playwright/test';
import { openHome, openMainTab, activeTimer, toasts } from './helpers';

// Functional coverage of the Routines section: template browsing, search and filters,
// starting a routine, copying/editing/deleting custom routines and the "New Routine" shortcut.

const routineCards = (page) => page.locator('main').getByRole('list').last().getByRole('listitem');
const resultCount = (page) => page.getByRole('status').filter({ hasText: /routines? found/ });
const card = (page, name) => routineCards(page).filter({ has: page.getByRole('heading', { name, exact: true }) });

async function openTemplates(page) {
  await openMainTab(page, 'Routines');
  const templates = page.getByRole('button', { name: 'Template Routines', exact: true });
  await templates.click();
  await expect(templates).toHaveAttribute('aria-pressed', 'true');
  await expect(resultCount(page)).toHaveText(/^[1-9]\d* routines? found$/);
}

test('My Routines starts empty for a new user', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await openMainTab(page, 'Routines');
    await expect(page.getByRole('button', { name: 'My Routines', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(resultCount(page)).toHaveText('0 routines found');
    await expect(page.getByText('No routines found')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('search, category, difficulty and tag filters narrow the template list', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await openTemplates(page);
    const total = await routineCards(page).count();
    expect(total).toBeGreaterThan(5);

    // Search matches name, description and tags
    const search = page.getByRole('searchbox', { name: 'Search routines' });
    await search.fill('yoga');
    await expect(card(page, 'Morning Yoga Flow')).toBeVisible();
    await expect(card(page, 'Tabata Burpees')).toHaveCount(0);
    await search.fill('zzz-no-such-routine');
    await expect(resultCount(page)).toHaveText('0 routines found');
    await page.getByRole('button', { name: 'Clear Filters' }).click();
    await expect(search).toHaveValue('');
    await expect(routineCards(page)).toHaveCount(total);

    const filters = page.getByRole('button', { name: 'Filters', exact: true });
    await filters.click();
    await expect(filters).toHaveAttribute('aria-expanded', 'true');

    await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Cardio' }).click();
    await expect(card(page, 'Tabata Burpees')).toBeVisible();
    await expect(card(page, 'Pomodoro Focus')).toHaveCount(0);
    for (const tags of await routineCards(page).locator('.ff-routine-card__tags').allInnerTexts()) {
      expect(tags).toMatch(/Cardio/);
    }

    await page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name: 'Advanced' }).click();
    await expect(card(page, 'Tabata Burpees')).toBeVisible();
    await expect(card(page, 'HIIT Beginner')).toHaveCount(0);

    await page.getByRole('button', { name: 'Clear Filters' }).first().click();
    await expect(routineCards(page)).toHaveCount(total);

    await page.getByRole('group', { name: 'Tags' }).getByRole('button', { name: 'pomodoro', exact: true }).click();
    await expect(card(page, 'Pomodoro Focus')).toBeVisible();
    await expect(card(page, 'Core Crusher')).toHaveCount(0);

    await filters.click();
    await expect(page.getByRole('group', { name: 'Difficulty' })).toBeHidden();
  } finally {
    await context.close();
  }
});

test('Start Solo runs a template as a step sequence and Stop returns to Routines', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await openTemplates(page);
    await card(page, 'Tabata Burpees').getByRole('button', { name: 'Start Solo' }).click();
    await expect(activeTimer(page)).toBeVisible();
    // The card counts work exercises; the sequence also has get-ready, rest and cool-down steps
    await expect(activeTimer(page).getByText(/^Step \d+ of 18: /)).toBeVisible();
    await expect(activeTimer(page)).toContainText('Burpees - Round 1');

    await page.getByRole('button', { name: 'Pause timer' }).click();
    await expect(page.getByRole('button', { name: 'Resume timer' })).toBeVisible();
    await page.getByRole('button', { name: 'Stop timer' }).click();
    await expect(activeTimer(page)).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Main sections' }).getByRole('button', { name: 'Routines' }))
      .toHaveAttribute('aria-current', 'page');
  } finally {
    await context.close();
  }
});

test('copy a template, edit it and delete it from My Routines', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await openTemplates(page);
    await card(page, 'Core Crusher').getByRole('button', { name: 'Copy template to My Routines' }).click();
    await expect(toasts(page)).toContainText('Template copied to My Routines');

    // The copy opens in the editor straight away
    const editor = page.getByRole('dialog', { name: 'Edit Workout' });
    await expect(editor).toBeVisible();
    await expect(editor.getByRole('textbox', { name: 'Name' })).toHaveValue('Core Crusher (Copy)');
    await editor.getByRole('textbox', { name: 'Name' }).fill('E2E Core');
    await editor.getByRole('textbox', { name: 'Description' }).fill('Edited by e2e');

    const stepToggles = editor.locator('button[aria-controls^="edit-timer-step-"]');
    const stepsBefore = await stepToggles.count();
    await editor.getByRole('button', { name: '+ Add Step' }).click();
    await expect(stepToggles).toHaveCount(stepsBefore + 1);
    await stepToggles.last().click();
    await editor.getByRole('textbox', { name: 'Step name' }).fill('E2E Finisher');
    await editor.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'cooldown', exact: true }).click();
    await expect(stepToggles.last()).toContainText(/E2E Finisher\s*30 sec • cooldown/);
    await expect(editor.getByRole('button', { name: `Move step ${stepsBefore + 1} down` })).toBeDisabled();
    await editor.getByRole('button', { name: `Move step ${stepsBefore + 1} up` }).click();
    await expect(stepToggles.nth(stepsBefore - 1)).toContainText('E2E Finisher');
    await expect(stepToggles.last()).not.toContainText('E2E Finisher');
    await expect(editor.getByText(`${stepsBefore + 1} steps •`)).toBeVisible();
    await editor.getByRole('button', { name: 'Save Changes' }).click();
    await expect(editor).toBeHidden();

    await page.getByRole('button', { name: 'My Routines', exact: true }).click();
    const copy = card(page, 'E2E Core');
    await expect(copy).toBeVisible();
    await expect(copy).toContainText('Edited by e2e');
    await expect(copy.getByRole('button', { name: 'Copy template to My Routines' })).toHaveCount(0);

    // Edit again, cancel: nothing changes
    await copy.getByRole('button', { name: 'Edit routine' }).click();
    await editor.getByRole('textbox', { name: 'Name' }).fill('Not saved');
    await editor.getByRole('button', { name: 'Cancel' }).click();
    await expect(card(page, 'E2E Core')).toBeVisible();

    // Copies survive a reload
    await page.reload();
    await openMainTab(page, 'Routines');
    await expect(card(page, 'E2E Core')).toBeVisible();

    // Delete: "Cancel" in the confirm dialog keeps it, "Yes" removes it
    await card(page, 'E2E Core').getByRole('button', { name: 'Delete routine' }).click();
    const confirm = page.getByRole('dialog', { name: 'Delete Routine' });
    await expect(confirm).toContainText('Delete "E2E Core"?');
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    await expect(card(page, 'E2E Core')).toBeVisible();
    await card(page, 'E2E Core').getByRole('button', { name: 'Delete routine' }).click();
    await confirm.getByRole('button', { name: 'Yes' }).click();
    await expect(toasts(page)).toContainText('Routine deleted');
    await expect(card(page, 'E2E Core')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('New Routine opens the routine builder', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await openMainTab(page, 'Routines');
    await page.getByRole('button', { name: 'New Routine' }).click();
    await expect(page.getByRole('heading', { name: 'Routine Builder' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Timer types' }).getByRole('button', { name: 'Composite' }))
      .toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('textbox', { name: 'Sequence name' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('a template can be started in a new focus room', async ({ browser }) => {
  const { context, page } = await openHome(browser);
  try {
    await openTemplates(page);
    await card(page, 'Pomodoro Focus').getByRole('button', { name: 'Start Pomodoro Focus in a focus room' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Focus Room' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Pomodoro Focus/).first()).toBeVisible();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
  } finally {
    await context.close();
  }
});
