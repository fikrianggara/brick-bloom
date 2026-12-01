import { MeshStandardMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { COLORS, COLOR_IDS } from '../domain/colors';
import { getMaterial } from './materials';

describe('TKT-002 AC-2: one shared MeshStandardMaterial per ColorId', () => {
  it.each(COLOR_IDS)('%s: shared instance with DBD §3.2 hex', (id) => {
    const m = getMaterial(id);
    expect(m).toBeInstanceOf(MeshStandardMaterial);
    expect(getMaterial(id)).toBe(m);
    expect(`#${m.color.getHexString()}`).toBe(COLORS[id].hex.toLowerCase());
    expect(m.roughness).toBe(0.35);
    expect(m.metalness).toBe(0);
  });

  it('distinct colors get distinct materials', () => {
    expect(new Set(COLOR_IDS.map(getMaterial)).size).toBe(COLOR_IDS.length);
  });
});
