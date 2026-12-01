import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PARTS, PART_IDS } from '../../domain/parts';
import { SEAM, STUD_H } from '../../domain/units';
import { getGeometry } from './cache';

const structuralIds = PART_IDS.filter((id) => PARTS[id].kind === 'structural');
const organicIds = PART_IDS.filter((id) => PARTS[id].kind === 'organic');

function box(id: (typeof PART_IDS)[number]) {
  return new Box3().setFromBufferAttribute(getGeometry(id).getAttribute('position') as never);
}

describe('TKT-002 AC-1: geometry cache per PartId', () => {
  it.each(PART_IDS)('%s: second call returns the same object', (id) => {
    expect(getGeometry(id)).toBe(getGeometry(id));
  });

  it('different parts get different geometries', () => {
    expect(getGeometry('plate-1x1')).not.toBe(getGeometry('plate-2x2'));
  });

  it.each(structuralIds)('%s: bbox = size - SEAM per side (+ STUD_H on top), origin at base center', (id) => {
    const { size, studs } = PARTS[id];
    const b = box(id);
    const top = studs.length > 0 ? STUD_H : 0;
    expect(b.min.x).toBeCloseTo(-size.x / 2 + SEAM, 5);
    expect(b.max.x).toBeCloseTo(size.x / 2 - SEAM, 5);
    expect(b.min.z).toBeCloseTo(-size.z / 2 + SEAM, 5);
    expect(b.max.z).toBeCloseTo(size.z / 2 - SEAM, 5);
    expect(b.min.y).toBeCloseTo(SEAM, 5);
    expect(b.max.y).toBeCloseTo(size.y - SEAM + top, 5);
  });

  it.each(organicIds)('%s: organic origin = center of base, extends along +z within size', (id) => {
    const { size } = PARTS[id];
    const b = box(id);
    expect(b.min.y).toBeCloseTo(0, 5);
    expect(b.min.z).toBeGreaterThanOrEqual(-0.05);
    expect(b.max.z).toBeLessThanOrEqual(size.z + 1e-6);
    expect(b.max.x).toBeLessThanOrEqual(size.x / 2 + 1e-6);
    expect(b.min.x).toBeCloseTo(-b.max.x, 5);
    expect(b.max.z).toBeGreaterThan(size.z * 0.9);
  });

  const petalIds = organicIds.filter((id) => id.startsWith('petal-'));
  const leafIds = organicIds.filter((id) => id.startsWith('leaf-'));

  it.each(petalIds)('%s: no stud on top, thickness within size.y', (id) => {
    expect(box(id).max.y).toBeLessThanOrEqual(PARTS[id].size.y + 1e-6);
  });

  it.each(leafIds)('%s: blade within size.y plus one stud on top', (id) => {
    expect(box(id).max.y).toBeCloseTo(PARTS[id].size.y + STUD_H, 5);
  });

  it.each(petalIds)('%s: teardrop outline (narrow base, widest mid-length, rounded tip)', (id) => {
    const { size } = PARTS[id];
    const pos = getGeometry(id).getAttribute('position');
    let widestZ = 0;
    let widest = 0;
    let baseHalfWidth = 0;
    let tipHalfWidth = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = Math.abs(pos.getX(i));
      const z = pos.getZ(i);
      if (x > widest) { widest = x; widestZ = z; }
      if (z < 0.08 * size.z) baseHalfWidth = Math.max(baseHalfWidth, x);
      if (z > 0.92 * size.z && z < 0.97 * size.z) tipHalfWidth = Math.max(tipHalfWidth, x);
    }
    expect(widest).toBeCloseTo(size.x / 2, 2);
    expect(widestZ / size.z).toBeGreaterThan(0.4);
    expect(widestZ / size.z).toBeLessThan(0.85);
    expect(baseHalfWidth).toBeLessThan(0.6 * widest);
    // rounded (not pointed) tip: still noticeably wide just below the tip
    expect(tipHalfWidth).toBeGreaterThan(0.2 * widest);
  });
});
