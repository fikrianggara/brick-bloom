import type { PlacedBrick, Vec3 } from './types';

/** Position of `b` at explode factor `f` (0 = assembled, 1 = fully exploded). */
export function explodedPos(b: PlacedBrick, f: number): Vec3 {
  const d = b.explodeDist * f;
  return { x: b.pos.x + b.explodeDir.x * d, y: b.pos.y + b.explodeDir.y * d, z: b.pos.z + b.explodeDir.z * d };
}
