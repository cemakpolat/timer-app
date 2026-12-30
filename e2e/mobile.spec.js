import { test, expect } from '@playwright/test';
import { mainNav, openMainTab, waitForAnimationsToSettle } from './helpers';

test.use({ isMobile: true, hasTouch: true });

for (const width of [320, 390, 600]) {
  for (const navPosition of ['top', 'bottom']) {
    test(`${width}px ${navPosition} navigation keeps every section readable and reachable`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await page.addInitScript((position) => {
        localStorage.setItem('designSpec', JSON.stringify({ layout: { navPosition: position } }));
        localStorage.setItem('designNavBottomMigrated', '1');
      }, navPosition);
      await page.goto('/');

      const nav = mainNav(page);
      for (const name of ['Focus Rooms', 'Timer', 'Routines']) {
        const button = nav.getByRole('button', { name, exact: true });
        await expect(button).toBeInViewport({ ratio: 1 });
        const size = await button.evaluate((element) => {
          const label = element.querySelector('span');
          return {
            height: element.getBoundingClientRect().height,
            fontSize: parseFloat(getComputedStyle(element).fontSize),
            labelFits: label.scrollWidth <= label.clientWidth,
          };
        });
        expect(size.height).toBeGreaterThanOrEqual(44);
        expect(size.fontSize).toBeGreaterThanOrEqual(12);
        expect(size.labelFits).toBe(true);
        await openMainTab(page, name);
      }

      await page.getByRole('button', { name: 'Template Routines', exact: true }).click();
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
      await expect(nav).toBeInViewport({ ratio: 1 });
      await openMainTab(page, 'Timer');
      await expect(page.getByRole('button', { name: 'Start timer', exact: true })).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      await openMainTab(page, 'Focus Rooms');
      await expect(page.getByRole('heading', { name: 'Focus Rooms', exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 600, height: 740 }]) {
  test(`settings docks to the bottom and keeps Close reachable at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      localStorage.setItem('designSpec', JSON.stringify({ layout: { navPosition: 'bottom' } }));
    });
    await page.goto('/');
    const opener = page.getByRole('button', { name: 'Settings', exact: true });
    await expect(page.getByRole('button', { name: 'World Clocks', exact: true })).toBeInViewport({ ratio: 1 });
    await expect(opener).toBeInViewport({ ratio: 1 });
    await opener.click();
    const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
    const close = settings.getByRole('button', { name: 'Close Settings', exact: true });

    for (const view of ['main', 'Design', 'Themes', 'Sound Settings']) {
      if (view !== 'main') await settings.getByRole('button', { name: view, exact: true }).click();
      await waitForAnimationsToSettle(page);
      const box = await settings.boundingBox();
      expect(box.x).toBe(0);
      expect(box.width).toBe(viewport.width);
      expect(box.y).toBeGreaterThanOrEqual(16);
      expect(Math.abs(viewport.height - (box.y + box.height))).toBeLessThanOrEqual(1);
      const lastButton = settings.getByRole('button').last();
      if (viewport.width === 320 && view === 'main') {
        await expect(lastButton).not.toBeInViewport({ ratio: 1 });
      }
      await lastButton.scrollIntoViewIfNeeded();
      await expect(lastButton).toBeInViewport({ ratio: 1 });
      await lastButton.click({ trial: true });
      await expect(close).toBeInViewport({ ratio: 1 });
      const closeBox = await close.boundingBox();
      expect(closeBox.width).toBeGreaterThanOrEqual(44);
      expect(closeBox.height).toBeGreaterThanOrEqual(44);
      if (view !== 'main' && view !== 'Sound Settings') {
        await settings.getByRole('button', { name: 'Back', exact: true }).click();
      }
    }

    await close.tap();
    await expect(settings).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test('mobile header and Settings dialogs and completion popup all open from the bottom', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('designSpec', JSON.stringify({ layout: { navPosition: 'bottom' } }));
  });
  await page.goto('/');

  const expectBottomSheet = async (popup) => {
    await expect(popup).toBeVisible();
    await popup.evaluate(async (element) => {
      await Promise.all(element.getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished));
    });
    const box = await popup.boundingBox();
    expect(box.x).toBe(0);
    expect(box.width).toBe(390);
    expect(box.y).toBeGreaterThanOrEqual(16);
    expect(Math.abs(844 - (box.y + box.height))).toBeLessThanOrEqual(1);
  };

  for (const [action, title, inSettings] of [
    ['World Clocks', 'World Clocks'],
    ['App Features', 'Welcome to Timer App', true],
    ['Send Feedback', 'Share Your Ideas', true],
  ]) {
    const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
    if (inSettings) {
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      await expectBottomSheet(settings);
    }
    await (inSettings ? settings : page).getByRole('button', { name: action, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: title, exact: true });
    await expectBottomSheet(dialog);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }

  await page.getByRole('button', { name: 'Support developers', exact: true }).click();
  await expectBottomSheet(page.getByRole('dialog', { name: 'Support This App', exact: true }));
  await page.keyboard.press('Escape');

  for (const [action, title] of [
    ['Adjust Theme Opacity', 'Theme Opacity'],
    ['Adjust Border Radius', 'Border Radius'],
  ]) {
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
    await settings.getByRole('button', { name: 'Themes', exact: true }).click();
    await settings.getByRole('button', { name: action, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: title, exact: true });
    await expectBottomSheet(dialog);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();
  }

  await openMainTab(page, 'Timer');
  await page.getByRole('spinbutton', { name: 'Seconds', exact: true }).fill('1');
  await page.getByRole('button', { name: 'Start timer', exact: true }).click();
  const celebration = page.getByRole('dialog', { name: 'Well Done!', exact: true });
  await expectBottomSheet(celebration);
  await celebration.getByRole('button', { name: 'Done', exact: true }).click();
});
