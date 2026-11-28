import { expect, test } from './fixtures';

// The garden demo on the landing page: the embedded watch screen gives the frame to the picture.
// The board is 5 by 3 cells, so a canvas of this size gives a cell of at least 48 px at 360 wide.
for (const size of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
  test(`landing demo at ${size.width}x${size.height}: the canvas fills the frame and the run advances`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    const frame = page.frameLocator('iframe[data-frame="watch"]');
    await expect(frame.locator('[data-screen="watch"] canvas')).toBeVisible();
    const box = (await page.locator('iframe[data-frame="watch"]').boundingBox())!;
    const canvas = (await frame.locator('canvas').boundingBox())!;
    expect(canvas.height, 'canvas height is most of the frame').toBeGreaterThanOrEqual(box.height - 6);
    expect(canvas.height, 'canvas height').toBeGreaterThanOrEqual(230);
    expect(canvas.width, 'canvas width').toBeGreaterThanOrEqual(size.width - 40);
    if (size.height < 700) expect(box.y + box.height, 'the frame stays in the first screen').toBeLessThanOrEqual(size.height);
    const tick = () => frame.locator('[data-screen="watch"]').getAttribute('data-tick').then(Number);
    const first = await tick();
    await expect.poll(tick, { timeout: 8000 }).toBeGreaterThan(first);
  });
}

test('landing demo at 1280 wide keeps the public watch controls and loads again on a resize', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const element = page.locator('iframe[data-frame="watch"]');
  const frame = page.frameLocator('iframe[data-frame="watch"]');
  await expect(frame.locator('[data-screen="watch"] canvas')).toBeVisible();
  expect(await element.getAttribute('src'), 'no compact option on desktop').not.toContain('compact');
  await expect(frame.getByRole('button', { name: '1x' })).toBeVisible();
  await expect(frame.getByRole('button', { name: '4x' })).toBeVisible();
  await expect(frame.getByRole('button', { name: 'Back' })).toBeVisible();
  await expect(frame.getByRole('button', { name: 'Previous level' })).toBeVisible();
  await expect(frame.getByRole('button', { name: 'Next level' })).toBeVisible();
  // The page width decides: a phone width gives the compact frame, and back to desktop gives the controls again.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(element).toHaveAttribute('src', /compact=1/);
  await expect(frame.locator('[data-screen="watch"] canvas')).toBeVisible();
  await expect(frame.getByRole('button', { name: 'Next level' })).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(element).not.toHaveAttribute('src', /compact/);
  await expect(frame.getByRole('button', { name: 'Next level' })).toBeVisible();
});
