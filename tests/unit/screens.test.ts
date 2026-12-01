import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = resolve(__dirname, '../../docs/screens');

/** Width/height from a PNG's IHDR chunk. */
function pngSize(file: string): { w: number; h: number } {
  const b = readFileSync(file);
  expect(b.subarray(1, 4).toString('ascii')).toBe('PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

describe('TKT-006 AC-9: screenshots of the 4 presets (and the gallery) are in docs/screens', () => {
  it.each(['aster', 'tulip', 'mawar', 'matahari', 'gallery'])('%s.png exists, 1280×800', (name) => {
    const file = resolve(dir, `${name}.png`);
    expect(existsSync(file)).toBe(true);
    const { w, h } = pngSize(file);
    // device scale factor may be 1 or 2 depending on the browser profile
    expect(w / h).toBeCloseTo(1280 / 800);
    expect([1280, 2560]).toContain(w);
  });
});
