import { expect, test } from './fixtures';

// Spec level-click-editor. The real page: pointer, touch and keyboard editing, and the layout on a phone.

const tile = (page: import('@playwright/test').Page, side: string, row: number, col: number) =>
  page.locator(`[data-compare="${side}-grid"] [data-row="${row}"][data-col="${col}"]`);

const palette = (page: import('@playwright/test').Page, ch: string) => page.locator(`[data-compare="palette"] input[data-tile="${ch}"]`);

for (const size of [{ width: 360, height: 640 }, { width: 1280, height: 800 }]) {
  test(`click editor at ${size.width}x${size.height}: move the flower, marks, results, no sideways scroll`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/#compare');
    await expect(page.locator('#compare')).toBeInViewport();
    await expect(page.locator('[data-compare="to-jump"]')).toBeVisible();
    await palette(page, '.').check();
    await tile(page, 'edited', 0, 1).click();
    await palette(page, 'f').check();
    await tile(page, 'edited', 0, 3).click();
    await expect(page.locator('[data-compare="original-result-label"]')).toHaveText('Won');
    await expect(page.locator('[data-compare="edited-result-label"]')).toHaveText('Not won');
    await expect(tile(page, 'edited', 0, 3)).toContainText('≠');
    await expect(tile(page, 'original', 0, 3)).toContainText('≠');
    for (const label of ['original-result-label', 'edited-result-label']) {
      const box = await page.locator(`[data-compare="${label}"]`).boundingBox();
      expect(box!.height).toBeGreaterThan(30);
    }
    const tileBox = await tile(page, 'edited', 0, 3).boundingBox();
    expect(tileBox!.width).toBeGreaterThanOrEqual(44);
    expect(tileBox!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.locator('[data-compare="restore"]').click();
    await expect(page.locator('[data-compare="edited-result-label"]')).toHaveText('Won');
    await expect(page.locator('[data-compare="edited-grid"] [data-changed="true"]')).toHaveCount(0);
  });
}

test('click editor by keyboard: arrows, Space and Enter place the chosen tile', async ({ page }) => {
  await page.goto('/#compare');
  await palette(page, '.').focus();
  await page.keyboard.press('Space');
  await tile(page, 'edited', 0, 0).focus();
  await page.keyboard.press('ArrowRight');
  await expect(tile(page, 'edited', 0, 1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(tile(page, 'edited', 0, 1)).toHaveAttribute('data-ch', '.');
  await expect(tile(page, 'edited', 0, 1)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await palette(page, 'f').focus();
  await page.keyboard.press('Space');
  await tile(page, 'edited', 0, 3).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('[data-compare="edited-result-label"]')).toHaveText('Not won');
  await page.locator('[data-compare="start"]').click();
  await page.locator('[data-compare="next"]').click();
  await expect(page.locator('[data-compare="step-status"]')).toContainText('not the final result');
});

test('click editor with reduced motion keeps the same labels', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#compare');
  await page.locator('[data-compare="example"]').click();
  await expect(page.locator('[data-compare="edited-result-label"]')).toHaveText('Not won');
  await expect(page.locator('[data-compare="original-result-label"]')).toHaveText('Won');
});
