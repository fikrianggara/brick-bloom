import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  BUDGET_BYTES, checkBudget, entryScripts, formatReport, initialJs, staticImports,
} from '../../scripts/check-bundle.mjs';

describe('TKT-006 AC-6: bundle budget checker (pure logic)', () => {
  it('finds the module entry and modulepreloads in dist/index.html', () => {
    const html = `<head><script type="module" crossorigin src="./assets/index-abc.js"></script>
      <link rel="modulepreload" crossorigin href="./assets/vendor-1.js"><link rel="stylesheet" href="./assets/index.css"></head>`;
    expect(entryScripts(html)).toEqual(['assets/index-abc.js', 'assets/vendor-1.js']);
  });

  it('collects static imports (import/export from, bare side-effect import) but not dynamic import()', () => {
    const code = 'import{a as b}from"./three-x.js";import"./side.js";export{c}from"./re.js";const l=()=>import("./lazy.js");import * as ns from \'./ns.js\'';
    expect(staticImports(code)).toEqual(['./three-x.js', './side.js', './re.js', './ns.js']);
  });

  it('walks the static graph from the entry once per file and sums gzip sizes; lazy chunks are excluded', () => {
    const files: Record<string, string> = {
      'assets/index.js': 'import"./a.js";import{x}from"./b.js";import("./lazy.js");' + 'x'.repeat(100),
      'assets/a.js': 'import"./b.js";' + 'a'.repeat(50),
      'assets/b.js': 'b'.repeat(70),
      'assets/lazy.js': 'z'.repeat(5000),
    };
    const result = initialJs(['assets/index.js'], (p: string) => Buffer.from(files[p]!));
    expect(result.files.map((f) => f.path)).toEqual(['assets/index.js', 'assets/a.js', 'assets/b.js']);
    const expected = ['assets/index.js', 'assets/a.js', 'assets/b.js'].reduce((s, p) => s + gzipSync(Buffer.from(files[p]!), { level: 9 }).length, 0);
    expect(result.totalGzip).toBe(expected);
  });

  it('fails above 450 KB gzip and passes at the limit', () => {
    expect(BUDGET_BYTES).toBe(450 * 1000);
    expect(checkBudget(450 * 1000).ok).toBe(true);
    expect(checkBudget(450 * 1000 + 1).ok).toBe(false);
    expect(checkBudget(450 * 1000 + 1).message).toMatch(/melebihi/);
  });

  it('the report lists each file and the total in kB', () => {
    const r = formatReport({ files: [{ path: 'assets/index.js', gzip: 1500 }], totalGzip: 1500 });
    expect(r).toContain('assets/index.js');
    expect(r).toContain('1.50 kB');
    expect(r).toContain('Total');
  });
});

describe('TKT-006 AC-6: wiring', () => {
  it('npm run check:bundle runs the checker on dist/; npm run e2e runs Playwright', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const pkg = JSON.parse(readFileSync(resolve(__dirname, '../../package.json'), 'utf8')) as { scripts: Record<string, string>; devDependencies: Record<string, string> };
    expect(pkg.scripts['check:bundle']).toBe('node scripts/check-bundle.mjs');
    expect(pkg.scripts.e2e).toContain('playwright test');
    expect(pkg.devDependencies['@playwright/test']).toBe('1.65.1');
  });
});
