import { expect, test } from '@playwright/test';
import { emptyBuild, idle, openApp, pick, placedIds } from './helpers';

// TRD §7: drag one brick from the tray to slotScreen(id).
test.describe('TKT-006 AC-8: drag and drop (TRD §7)', () => {
  test('drag the base plate from the tray onto its slot', async ({ page }) => {
    await openApp(page);
    await pick(page, 'Aster');
    await emptyBuild(page);
    const item = page.getByRole('button', { name: /Plate 4×4 Terakota/ });
    const box = (await item.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    const slot = (await page.evaluate(() => window.__bb!.slotScreen('base-01')))!;
    expect(slot).not.toBeNull();
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      await page.mouse.move(box.x + box.width / 2 + (slot.x - box.x - box.width / 2) * t, box.y + box.height / 2 + (slot.y - box.y - box.height / 2) * t);
    }
    await expect.poll(() => page.evaluate(() => window.__bb!.state().drag?.snappedId ?? null)).toBe('base-01');
    await page.mouse.up();
    await idle(page);
    expect(await placedIds(page)).toEqual(['base-01']);
  });
});
