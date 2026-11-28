import { expect, test } from './fixtures';

// Spec jump-compare. The real page, real clicks, no network after load.

const drawn = (page: import('@playwright/test').Page, side: 'left' | 'right') => page.locator(`[data-jump="${side}-scene"] svg`);

for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`jump comparison at ${size.width}x${size.height}: one press shows both panels and both numbers`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/#jump-compare');
    const root = page.locator('#jump-compare');
    await expect(root).toBeInViewport();
    await expect(drawn(page, 'right')).toBeVisible({ timeout: 2000 });
    await expect(root.locator('[data-jump="earlier"]')).toHaveCount(0);
    await expect(root.getByRole('button', { name: 'Show the earlier jump' })).toHaveCount(0);
    await expect(root.locator('[data-jump="before-value"]')).toContainText('22 frames');
    await page.locator('[data-jump="widen"]').click();
    await expect(drawn(page, 'left')).toBeVisible({ timeout: 2000 });
    await expect(drawn(page, 'right')).toBeVisible({ timeout: 2000 });
    await expect(root).not.toContainText('Not shown yet');
    await expect(page.locator('[data-jump="status"]')).toContainText('loses at tick 241');
    await expect(page.locator('[data-jump="right-title"]')).toHaveText('Earlier jump at tick 235');
    await expect(page.locator('[data-jump="before-value"]')).toContainText('0.37 s (22 frames)');
    await expect(page.locator('[data-jump="after-value"]')).toContainText('0.17 s (10 frames)');
    await page.locator('[data-jump="restart"]').focus();
    await page.keyboard.press('Enter');
    await page.locator('[data-jump="step"]').click();
    await expect(page.locator('[data-jump="tick"]')).toHaveText('Tick 221 of 300');
    await page.locator('[data-jump="reset"]').click();
    await expect(page.locator('[data-jump="after-value"]')).not.toContainText('frames');
    await expect(drawn(page, 'right')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('jump comparison has no horizontal scroll at 360 px after the press', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/#jump-compare');
  await page.locator('[data-jump="widen"]').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('jump comparison does not run by itself with reduced motion and the steps work', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('[data-jump="widen"]').click();
  await expect(page.locator('[data-jump="tick"]')).toHaveText('Tick 300 of 300');
  await expect(page.locator('[data-jump="left-text"]')).toContainText('run lost');
  await expect(page.locator('[data-jump="right-text"]')).toContainText('jump taken at tick 235');
  await expect(drawn(page, 'left')).toBeVisible();
  await expect(drawn(page, 'right')).toBeVisible();
  await page.locator('[data-jump="restart"]').click();
  await page.locator('[data-jump="step"]').click();
  await expect(page.locator('[data-jump="tick"]')).toHaveText('Tick 221 of 300');
  await page.locator('[data-jump="back"]').click();
  await expect(page.locator('[data-jump="tick"]')).toHaveText('Tick 220 of 300');
});
test('a click on the slider track while the comparison plays goes to that tick and pauses', async ({ page }) => {
  await page.goto('/#jump-compare');
  await page.locator('[data-jump="widen"]').click();
  const range = page.locator('[data-jump="range"]');
  const play = page.locator('[data-jump="play"]');
  await expect(play).toHaveText('Pause');
  const min = Number(await range.getAttribute('min'));
  const max = Number(await range.getAttribute('max'));
  const wanted = min + (max - min) / 3;
  await range.scrollIntoViewIfNeeded();
  const box = (await range.boundingBox())!;
  await page.mouse.click(box.x + box.width / 3, box.y + box.height / 2);
  const value = Number(await range.inputValue());
  expect(Math.abs(value - wanted)).toBeLessThanOrEqual(5);
  await expect(page.locator('[data-jump="tick"]')).toHaveText(`Tick ${value} of ${max}`);
  await expect(play).toHaveText('Play');
  await expect(drawn(page, 'left')).toBeVisible();
  await expect(drawn(page, 'right')).toBeVisible();
  await page.waitForTimeout(400);
  await expect(range).toHaveValue(String(value));
  await play.click();
  await expect(play).toHaveText('Pause');
  await expect(page.locator('[data-jump="tick"]')).not.toHaveText(`Tick ${value} of ${max}`, { timeout: 3000 });
});