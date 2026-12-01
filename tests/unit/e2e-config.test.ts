import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../../playwright.config';
import vitestConfig from '../../vitest.config.ts';

const root = resolve(__dirname, '../..');
const e2eDir = resolve(root, 'tests/e2e');
const specs = readdirSync(e2eDir).filter((f) => f.endsWith('.spec.ts'));
const source = specs.map((f) => readFileSync(resolve(e2eDir, f), 'utf8')).join('\n');

describe('TKT-006 AC-8: Playwright e2e suite (TRD §7) is wired', () => {
  it('webServer builds the test mode and previews on 4190; chromium, firefox and webkit projects', () => {
    const server = Array.isArray(config.webServer) ? config.webServer[0]! : config.webServer!;
    expect(server.command).toContain('npm run build:test');
    expect(server.command).toContain('vite preview');
    expect(server.url).toBe('http://localhost:4190');
    expect(config.testDir).toBe('tests/e2e');
    expect(config.projects!.map((p) => p.name)).toEqual(['chromium', 'firefox', 'webkit']);
  });

  it('every spec names TKT-006 AC-8 and the TRD §7 flows are covered', () => {
    for (const f of specs) expect(readFileSync(resolve(e2eDir, f), 'utf8')).toContain('TKT-006 AC-8');
    expect(source).toMatch(/autoplay builds it to completion/);
    expect(source).toMatch(/place 3 bricks via Space/);
    expect(source).toMatch(/slotScreen\('base-01'\)/);
    expect(source).toMatch(/supporting brick is refused/);
    expect(source).toMatch(/reload keeps progress/);
  });

  it('vitest keeps excluding tests/e2e', () => {
    expect(vitestConfig.test?.exclude).toContain('tests/e2e/**');
  });
});
