import { describe, expect, it, vi } from 'vitest';
import { createThumbnailCache, linearToSrgb8, THUMB_SIZE } from './thumbnails';

describe('TKT-004 AC-7: thumbnails are cached per (part, color)', () => {
  it('the renderer runs once per key, repeated lookups hit the cache', () => {
    const render = vi.fn((p: string, c: string) => `data:${p}/${c}`);
    const thumb = createThumbnailCache(render);
    expect(thumb('petal-1x2', 'white')).toBe('data:petal-1x2/white');
    thumb('petal-1x2', 'white');
    thumb('petal-1x2', 'white');
    thumb('petal-1x2', 'pink');
    thumb('hub-2x2', 'white');
    thumb('petal-1x2', 'pink');
    expect(render).toHaveBeenCalledTimes(3);
    expect(render.mock.calls).toEqual([['petal-1x2', 'white'], ['petal-1x2', 'pink'], ['hub-2x2', 'white']]);
  });

  it('a failed render (no GL ⇒ null) is cached too, so the UI falls back to a swatch without retrying', () => {
    const render = vi.fn(() => null);
    const thumb = createThumbnailCache(render);
    expect(thumb('plate-4x4', 'terracotta')).toBeNull();
    expect(thumb('plate-4x4', 'terracotta')).toBeNull();
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('96×96 render target; linear → sRGB conversion of the read-back pixels', () => {
    expect(THUMB_SIZE).toBe(96);
    expect(linearToSrgb8(0)).toBe(0);
    expect(linearToSrgb8(255)).toBe(255);
    expect(linearToSrgb8(54)).toBeGreaterThan(120); // ~0.21 linear ≈ 0.5 sRGB
  });
});
