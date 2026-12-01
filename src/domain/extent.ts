import { PARTS } from './parts';
import type { PlacedBrick, Vec3 } from './types';
import { add, length, rotateYXZ } from './vec';

/** Footprint (w along x, d along z) of a grid part after its Y rotation. */
export function footprint(b: PlacedBrick): { w: number; d: number } {
  const { x, z } = PARTS[b.partId].size;
  const quarter = Math.round(b.rot.y / 90);
  return Math.abs(quarter) % 2 === 1 ? { w: z, d: x } : { w: x, d: z };
}

/** World AABB of a grid part (origin = center of its bottom face), shrunk by `inset` per side. */
export function gridBox(b: PlacedBrick, inset = 0): { min: Vec3; max: Vec3 } {
  const { w, d } = footprint(b);
  const h = PARTS[b.partId].size.y;
  return {
    min: { x: b.pos.x - w / 2 + inset, y: b.pos.y + inset, z: b.pos.z - d / 2 + inset },
    max: { x: b.pos.x + w / 2 - inset, y: b.pos.y + h - inset, z: b.pos.z + d / 2 - inset },
  };
}

/** Bounding sphere of a free part: local frame has the base at origin, length along +z. */
export function freeSphere(b: PlacedBrick): { center: Vec3; radius: number } {
  const s = PARTS[b.partId].size;
  return { center: add(b.pos, rotateYXZ({ x: 0, y: s.y / 2, z: s.z / 2 }, b.rot)), radius: length(s) / 2 };
}

/** Conservative world extent of any brick (AABB for grid, sphere box for free). */
export function brickExtent(b: PlacedBrick): { min: Vec3; max: Vec3 } {
  if (PARTS[b.partId].placement === 'grid') return gridBox(b);
  const { center: c, radius: r } = freeSphere(b);
  return { min: { x: c.x - r, y: c.y - r, z: c.z - r }, max: { x: c.x + r, y: c.y + r, z: c.z + r } };
}
