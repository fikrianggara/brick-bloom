import { expect, test } from '@playwright/test';
import { emptyBuild, idle, openApp, pick } from './helpers';

// TKT-006 polish c: the first brick of a new kind must not stall more than steady-state frames.
// Records the worst rAF gap around each action; numbers are attached as annotations.
test.describe('TKT-006 AC-8: frame-time probe (polish c)', () => {
  test('the first placement costs about the same as later ones', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'timing probe runs on chromium only');
    await openApp(page);
    await pick(page, 'Matahari');
    const worst = async (action: () => Promise<void>) => {
      await page.evaluate(() => {
        const p = { last: performance.now(), max: 0, on: true };
        const tick = (t: number) => { p.max = Math.max(p.max, t - p.last); p.last = t; if (p.on) requestAnimationFrame(tick); };
        requestAnimationFrame((t) => { p.last = t; requestAnimationFrame(tick); });
        (window as unknown as { __probe: typeof p }).__probe = p;
      });
      await page.waitForTimeout(100);
      await action();
      await idle(page);
      await page.waitForTimeout(300);
      return page.evaluate(() => {
        const p = (window as unknown as { __probe: { on: boolean; max: number } }).__probe;
        p.on = false;
        return Math.round(p.max);
      });
    };
    const enterBuild = await worst(() => emptyBuild(page));
    const place1 = await worst(() => page.keyboard.press(' '));
    const place2 = await worst(() => page.keyboard.press(' '));
    const place3 = await worst(() => page.keyboard.press(' '));
    info.annotations.push({ type: 'frame-ms', description: JSON.stringify({ enterBuild, place1, place2, place3 }) });
    console.log('frame-ms', JSON.stringify({ enterBuild, place1, place2, place3 }));
    expect(place1).toBeLessThanOrEqual(Math.max(place2, place3) * 1.5 + 50);
  });
});
