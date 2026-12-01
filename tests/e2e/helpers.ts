import { expect, type Page } from '@playwright/test';
import type { BbHook } from '../../src/test-hooks';

declare global {
  interface Window { __bb?: BbHook }
}

/** Console errors and uncaught exceptions (CSP violations show up as console errors). */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Open the app (it starts in the gallery) and wait for the test hook. */
export async function openApp(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.__bb));
  await expect(page.getByRole('dialog', { name: 'Galeri bunga' })).toBeVisible();
}

/** Pick a flower card in the gallery. */
export async function pick(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${name},`) }).click();
  await expect(page.getByRole('dialog', { name: 'Galeri bunga' })).toBeHidden();
}

/** BUILD with an empty flower: 2, then "Mulai rakit" on the completion overlay. */
export async function emptyBuild(page: Page): Promise<void> {
  await page.keyboard.press('2');
  await page.getByRole('button', { name: 'Mulai rakit' }).click();
  await idle(page);
  await expect.poll(() => placedCount(page)).toBe(0);
}

export const idle = (page: Page) => page.evaluate(() => window.__bb!.idle());
export const placedCount = (page: Page) => page.evaluate(() => window.__bb!.state().placed.size);
export const placedIds = (page: Page) => page.evaluate(() => [...window.__bb!.state().placed]);
export const brickTotal = (page: Page) => page.evaluate(() => window.__bb!.state().blueprint!.bricks.length);
