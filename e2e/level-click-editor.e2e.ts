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


// Close-out pass lines, measured after one press on the example button.
for (const size of [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`compare section reads in one place at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/#compare');
    const button = page.locator('[data-compare="example"]');
    await button.click();
    const summary = page.locator('[data-compare="summary"]');
    await expect(summary).toHaveText('Original board: Won on turn 2. Edited board: Not won. First difference: turn 2.');
    const b = (await button.boundingBox())!;
    const s = (await summary.boundingBox())!;
    expect(s.y - (b.y + b.height)).toBeLessThan(200);
    const won = (await page.locator('[data-compare="original-result-label"]').boundingBox())!;
    const lost = (await page.locator('[data-compare="edited-result-label"]').boundingBox())!;
    expect(Math.abs(won.y - lost.y)).toBeLessThan(40);
    await expect(page.locator('details.cmp-details')).not.toHaveAttribute('open', '');
    const section = (await page.locator('#compare').boundingBox())!;
    if (size.width === 390) expect(section.height).toBeLessThan(1900);
    if (size.width === 1440) expect(section.height).toBeLessThan(1300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.locator('[data-compare="edited-scene"] [data-changed-mark]')).toHaveCount(2);
    await expect(page.locator('[data-compare="original-scene"] [data-changed-mark]')).toHaveCount(2);
    const tileBox = (await tile(page, 'edited', 0, 3).boundingBox())!;
    expect(tileBox.width).toBeGreaterThanOrEqual(44);
  });
}

test('closed Details has no layout box inside it, and opens in full', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/#compare');
  await page.locator('[data-compare="example"]').click();
  const details = page.locator('details.cmp-details');
  await expect(details).not.toHaveAttribute('open', '');
  const boxes = await details.evaluate((el) =>
    Array.from(el.querySelectorAll('*'))
      .filter((n) => !n.closest('summary'))
      .map((n) => { const r = n.getBoundingClientRect(); return r.width * r.height + r.width + r.height; }));
  expect(boxes.length).toBeGreaterThan(0);
  expect(boxes.every((v) => v === 0)).toBe(true);
  await details.locator('summary').click();
  await expect(details.locator('table').first()).toBeVisible();
  await expect(details.getByText('The saved moves').first()).toBeVisible();
});
