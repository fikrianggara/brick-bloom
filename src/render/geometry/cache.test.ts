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
});
