import { expect, test } from '@playwright/test';
import { brickTotal, collectErrors, emptyBuild, idle, openApp, pick, placedCount, placedIds } from './helpers';

// TRD §7: pick a flower → autoplay to completion; place 3 bricks via Space.
test.describe('TKT-006 AC-8: build (TRD §7)', () => {
  test('pick a flower in the gallery → autoplay builds it to completion', async ({ page }) => {
    const errors = collectErrors(page);
    await openApp(page);
    await pick(page, 'Tulip');
    await emptyBuild(page);
    await page.keyboard.press('a');
    const total = await brickTotal(page);
    await expect.poll(() => placedCount(page), { timeout: 45_000 }).toBe(total);
    await idle(page);
    await expect(page.getByRole('dialog', { name: 'Bunga selesai' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bunga lain' })).toBeVisible();
    expect(await page.evaluate(() => window.__bb!.state().autoplay)).toBe(false);
    expect(errors).toEqual([]);
  });

  test('place 3 bricks via Space', async ({ page }) => {
    await openApp(page);
    await pick(page, 'Aster');
    await emptyBuild(page);
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press(' ');
      await page.waitForTimeout(150); // Space is rate-limited to one action per 120 ms
    }
    await idle(page);
    expect(await placedIds(page)).toEqual(['base-01', 'stem-01', 'stem-02']);
    await expect(page.getByRole('complementary', { name: 'Langkah' })).toContainText('Langkah 4 / 12');
  });

  test('G opens the gallery from BUILD (animation finished first) and the card shows progress', async ({ page }) => {
    await openApp(page);
    await pick(page, 'Mawar');
    await emptyBuild(page);
    await page.keyboard.press(' ');
    await page.keyboard.press('g');
    await expect(page.getByRole('dialog', { name: 'Galeri bunga' })).toBeVisible();
    expect(await page.evaluate(() => window.__bb!.state().placed.size)).toBe(1);
    await idle(page); // resolves: nothing left animating
    await expect(page.getByRole('button', { name: /^Mawar,.*4%/ })).toBeVisible();
  });
});
