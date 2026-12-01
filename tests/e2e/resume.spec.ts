import { expect, test } from '@playwright/test';
import { emptyBuild, idle, openApp, pick, placedIds } from './helpers';

// TRD §7: reload keeps progress (FR-02 resume dialog).
test.describe('TKT-006 AC-8: persistence (TRD §7)', () => {
  test('reload keeps progress: the card shows x%, picking it offers Lanjutkan', async ({ page }) => {
    await openApp(page);
    await pick(page, 'Aster');
    await emptyBuild(page);
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press(' ');
      await page.waitForTimeout(150);
    }
    await idle(page);
    const before = await placedIds(page);
    expect(before).toHaveLength(5);
    await page.waitForTimeout(600); // debounced write (≤ 500 ms, FR-42)
    await page.reload();
    await openApp(page);
    await expect(page.getByRole('button', { name: /^Aster,.*14%/ })).toBeVisible();
    await pick(page, 'Aster');
    const dialog = page.getByRole('dialog', { name: 'Lanjutkan progres' });
    await expect(dialog).toContainText('5 / 36');
    await dialog.getByRole('button', { name: 'Lanjutkan' }).click();
    expect(await placedIds(page)).toEqual(before);
    expect(await page.evaluate(() => window.__bb!.state().mode)).toBe('BUILD');
  });
});
