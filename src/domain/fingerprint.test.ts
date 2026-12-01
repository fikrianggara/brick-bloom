import { describe, expect, it } from 'vitest';
import { fingerprint, fnv1a32 } from './fingerprint';

describe('TKT-001 AC-4: fingerprint is FNV-1a 32-bit hex of JSON.stringify(bricks)', () => {
  it('matches FNV-1a 32-bit reference vectors', () => {
    expect(fnv1a32('')).toBe('811c9dc5');
    expect(fnv1a32('a')).toBe('e40c292c');
    expect(fnv1a32('foobar')).toBe('bf9cf968');
  });
  it('hashes JSON.stringify(bricks)', () => {
    expect(fingerprint([])).toBe(fnv1a32('[]'));
    expect(fingerprint([])).toMatch(/^[0-9a-f]{8}$/);
  });
});
