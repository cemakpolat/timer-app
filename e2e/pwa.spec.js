import { test, expect } from '@playwright/test';
import { activeTimer, openMainTab } from './helpers';

test('production PWA caches the shell and unopened routines for an offline launch', async ({ page, context, request }) => {
  test.skip(Boolean(process.env.E2E_DEV_SERVER), 'Service workers are production-only');
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  const manifestUrl = await page.locator('link[rel="manifest"]').getAttribute('href');
  const response = await request.get(manifestUrl);
  const manifest = await response.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.id).toBe('/');
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ sizes: '192x192', type: 'image/png' }),
    expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
  ]));
  for (const icon of manifest.icons) {
    expect((await request.get(new URL(icon.src, response.url()).href)).ok()).toBe(true);
  }

  const cachedUrls = await page.evaluate(async () => {
    const entries = await Promise.all((await caches.keys()).map(async (key) => (
      (await (await caches.open(key)).keys()).map((entry) => entry.url)
    )));
    return entries.flat();
  });
  expect(cachedUrls.length).toBeGreaterThan(0);
  expect(cachedUrls.every((url) => new URL(url).origin === new URL(page.url()).origin)).toBe(true);
  expect(cachedUrls.some((url) => /\/(sounds|videos|background-images)\//.test(url))).toBe(false);

  await context.setOffline(true);
  await page.goto('/?offline-launch=1');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await openMainTab(page, 'Routines');
  await expect(page.getByRole('button', { name: 'Template Routines', exact: true })).toBeVisible();
  await openMainTab(page, 'Timer');
  await page.getByRole('spinbutton', { name: 'Seconds', exact: true }).fill('30');
  await page.getByRole('button', { name: 'Start timer', exact: true }).click();
  await expect(activeTimer(page)).toBeVisible();
  await expect(activeTimer(page).getByText('00:28', { exact: true })).toBeVisible({ timeout: 5000 });
  await page.getByRole('button', { name: 'Stop timer', exact: true }).click();
  await expect(activeTimer(page)).toBeHidden();
});
