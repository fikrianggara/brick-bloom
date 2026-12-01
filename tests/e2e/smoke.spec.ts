import { expect, test } from '@playwright/test';
import { collectErrors, idle, openApp, pick } from './helpers';

// Smoke for every browser project (NFR-08): CSP-clean load, 4 flowers render, gallery round trip.
test.describe('TKT-006 AC-8: smoke', () => {
  test('gallery → each flower loads under the CSP without console errors', async ({ page }) => {
    const errors = collectErrors(page);
    await openApp(page);
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(csp).toContain("script-src 'self'");
    await expect(page.getByRole('button', { name: /brick/ })).toHaveCount(4);
    for (const name of ['Aster', 'Tulip', 'Mawar', 'Matahari']) {
      await pick(page, name);
      await expect(page.locator('canvas')).toBeVisible();
      await idle(page);
      await page.keyboard.press('g');
    }
    expect(errors).toEqual([]);
  });
});
