import { test, expect } from '@playwright/test';
import { openApp } from './helpers';

// Running CSS/Web animations, ignoring the background crossfade (kept short on purpose)
const runningAnimations = (page) => page.evaluate(() => document.getAnimations()
  .filter((animation) => animation.playState === 'running')
  .filter((animation) => !animation.effect?.target?.closest?.('.app-background-layer'))
  .map((animation) => ({
    name: animation.animationName || animation.transitionProperty || animation.constructor.name,
    target: animation.effect?.target?.className || animation.effect?.target?.tagName,
  })));

test('reduced motion: no confetti and no running animations', async ({ browser }) => {
  const { context, page } = await openApp(browser, { reducedMotion: 'reduce' });
  try {
    await page.goto('/');
    expect(await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');

    await page.getByRole('button', { name: 'Timer', exact: true }).click();
    await page.getByRole('spinbutton', { name: 'Seconds' }).fill('2');
    await page.getByRole('button', { name: 'Start timer' }).click();
    await expect(page.getByRole('button', { name: 'Pause timer' })).toBeVisible();
    await expect.poll(() => runningAnimations(page)).toEqual([]);

    // The finish celebration is shown without the confetti animation
    const celebration = page.getByRole('dialog', { name: 'Well Done!' });
    await expect(celebration).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.confetti')).toHaveCount(0);
    await expect.poll(() => runningAnimations(page)).toEqual([]);
  } finally {
    await context.close();
  }
});

test('without reduced motion the celebration shows confetti', async ({ browser }) => {
  const { context, page } = await openApp(browser, { reducedMotion: 'no-preference' });
  try {
    await page.goto('/');
    await page.getByRole('button', { name: 'Timer', exact: true }).click();
    await page.getByRole('spinbutton', { name: 'Seconds' }).fill('2');
    await page.getByRole('button', { name: 'Start timer' }).click();
    await expect(page.getByRole('dialog', { name: 'Well Done!' })).toBeVisible({ timeout: 15_000 });
    expect(await page.locator('.confetti').count()).toBeGreaterThan(0);
  } finally {
    await context.close();
  }
});
