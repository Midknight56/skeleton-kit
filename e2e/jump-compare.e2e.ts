import { expect, test } from './fixtures';

// Spec jump-compare. The real page, real clicks, no network after load.

for (const size of [{ width: 360, height: 640 }, { width: 1280, height: 800 }]) {
  test(`jump comparison at ${size.width}x${size.height}: anchor, widen, earlier jump, reset`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/#jump-compare');
    const root = page.locator('#jump-compare');
    await expect(root).toBeInViewport();
    await expect(root.locator('[data-jump="before-value"]')).toHaveText('22');
    await page.locator('[data-jump="widen"]').click();
    await expect(page.locator('[data-jump="status"]')).toContainText('loses at tick 241');
    await page.locator('[data-jump="earlier"]').click();
    await expect(page.locator('[data-jump="status"]')).toContainText('tick 235');
    await expect(page.locator('[data-jump="after-value"]')).toHaveText('10');
    await page.locator('[data-jump="restart"]').focus();
    await page.keyboard.press('Enter');
    await page.locator('[data-jump="step"]').click();
    await expect(page.locator('[data-jump="tick"]')).toHaveText('Tick 221 of 300');
    await page.locator('[data-jump="reset"]').click();
    await expect(page.locator('[data-jump="after-value"]')).toHaveText('–');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('jump comparison does not run by itself with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('[data-jump="widen"]').click();
  await expect(page.locator('[data-jump="tick"]')).toHaveText('Tick 300 of 300');
  await expect(page.locator('[data-jump="left-text"]')).toContainText('run lost');
});