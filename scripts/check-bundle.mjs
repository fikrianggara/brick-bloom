#!/usr/bin/env node
// Initial-JS budget (NFR-03, TKT-006 AC-6): gzip-sum the entry script of dist/index.html plus
// every chunk it reaches through static imports. Lazy chunks (dynamic import()) are not initial.
// Usage: npm run build && npm run check:bundle   (exit 1 when over budget)
import { readFileSync } from 'node:fs';
import { dirname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

/** 450 kB (vite's kB = 1000 bytes; the stricter reading of "450 KB"). */
export const BUDGET_BYTES = 450 * 1000;

const strip = (p) => normalize(p.replace(/^\.?\//, '')).replace(/\\/g, '/');

/** Module entry scripts and modulepreload links of the built index.html, relative to dist/. */
export function entryScripts(html) {
  const out = [];
  for (const m of html.matchAll(/<script\b[^>]*type="module"[^>]*\bsrc="([^"]+)"[^>]*>/g)) out.push(strip(m[1]));
  for (const m of html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*\bhref="([^"]+)"[^>]*>/g)) out.push(strip(m[1]));
  return out;
}

/** Specifiers of static `import … from`, bare `import "…"` and `export … from` (not dynamic import()). */
export function staticImports(code) {
  const out = [];
  const re = /(?:^|[^\w$.])(?:import|export)\s*(?:[\w$*{}\s,]+?\s*from\s*)?(["'])([^"']+)\1/g;
  for (const m of code.matchAll(re)) out.push(m[2]);
  return out;
}

/** Walk the static import graph from `entries`; `read(path)` returns the file bytes (paths relative to dist/). */
export function initialJs(entries, read) {
  const seen = new Set();
  const files = [];
  const queue = [...entries];
  while (queue.length > 0) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    const buf = read(path);
    files.push({ path, gzip: gzipSync(buf, { level: 9 }).length });
    for (const spec of staticImports(buf.toString('utf8'))) {
      if (spec.startsWith('.')) queue.push(strip(join(dirname(path), spec)));
    }
  }
  return { files, totalGzip: files.reduce((s, f) => s + f.gzip, 0) };
}

const kb = (n) => `${(n / 1000).toFixed(2)} kB`;

export function checkBudget(totalGzip, limit = BUDGET_BYTES) {
  return totalGzip <= limit
    ? { ok: true, message: `OK: JS awal ${kb(totalGzip)} gzip ≤ ${kb(limit)}` }
    : { ok: false, message: `GAGAL: JS awal ${kb(totalGzip)} gzip melebihi ${kb(limit)}` };
}

export function formatReport({ files, totalGzip }) {
  const rows = files.map((f) => `  ${f.path.padEnd(48)} ${kb(f.gzip).padStart(12)}`);
  return [...rows, `  ${'Total'.padEnd(48)} ${kb(totalGzip).padStart(12)}`].join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const result = initialJs(entryScripts(html), (p) => readFileSync(join(dist, p)));
  const verdict = checkBudget(result.totalGzip);
  console.log(formatReport(result));
  console.log(verdict.message);
  process.exit(verdict.ok ? 0 : 1);
}
