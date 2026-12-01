import { expect, test } from '@playwright/test';
import { idle, openApp, pick, placedCount } from './helpers';

// TRD §7: DISASSEMBLE refuses a supporting brick.
test.describe('TKT-006 AC-8: disassemble (TRD §7)', () => {
  test('clicking a supporting brick is refused with a tooltip; a free brick comes off', async ({ page }) => {
    await openApp(page);
    await pick(page, 'Aster');
    await page.keyboard.press('3');
    const total = await placedCount(page);
    const base = (await page.evaluate(() => window.__bb!.slotScreen('base-01')))!;
    await page.mouse.move(base.x, base.y);
    await expect(page.getByRole('tooltip')).toHaveText('Lepas dulu brick di atasnya');
    await page.mouse.click(base.x, base.y);
    await idle(page);
    expect(await placedCount(page)).toBe(total);
    expect(await page.evaluate(() => window.__bb!.state().placed.has('base-01'))).toBe(true);

    const top = (await page.evaluate(() => window.__bb!.slotScreen('center-12')))!;
    await page.mouse.click(top.x, top.y);
    await idle(page);
    expect(await placedCount(page)).toBe(total - 1);
  });
});
