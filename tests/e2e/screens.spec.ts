import { expect, test } from '@playwright/test';
import { idle, openApp, pick } from './helpers';

// AC-9 visual review: assembled flowers in VIEW + the gallery, 1280×800, into docs/screens/.
// Opt-in so normal e2e runs never touch the working tree:  SCREENS=1 npx playwright test screens --project=chromium
test.describe('TKT-006 AC-8 / AC-9: screenshots for visual review', () => {
  test.skip(!process.env.SCREENS, 'set SCREENS=1 to (re)generate docs/screens');

  test('gallery + 4 presets assembled in VIEW', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'screens are taken with chromium');
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await expect(page.locator('.card img')).toHaveCount(4);
    await page.screenshot({ path: 'docs/screens/gallery.png' });
    for (const [name, file] of [['Aster', 'aster'], ['Tulip', 'tulip'], ['Mawar', 'mawar'], ['Matahari', 'matahari']] as const) {
      await pick(page, name);
      await idle(page);
      expect(await page.evaluate(() => window.__bb!.state().mode)).toBe('VIEW');
      await page.mouse.move(2, 400); // no hover tooltip
      await page.waitForTimeout(1200); // camera settles, shadows drawn
      await page.screenshot({ path: `docs/screens/${file}.png` });
      await page.keyboard.press('g');
    }
  });
});
