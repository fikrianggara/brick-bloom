import { brickExtent } from './extent';
import { PARTS } from './parts';
import type { PlacedBrick, Vec3 } from './types';
import { add, length, scale } from './vec';

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

const memo = new WeakMap<readonly PlacedBrick[], Map<string, Vec3>>();

/**
 * Hierarchical explode offsets at f = 1, memoized per bricks array.
 * A brick rides along with its support (parent = the structural `dependsOn`
 * entry with the largest offset, else any dependency with the largest offset)
 * and then moves along its own `explodeDir` until it has travelled
 * `explodeDist` along that direction in total:
 *   offset(b) = offset(parent) + explodeDir × max(0, explodeDist − offset(parent)·explodeDir)
 * When the parent moves perpendicular (petal on a rising hub, leaf on a stem)
 * this is offset(parent) + explodeDir × explodeDist; for collinear chains
 * (stem, hub, center) the depth-scaled explodeDist (TRD §4.1 rule 7) is not
 * compounded.
 */
export function explodeOffsets(bricks: readonly PlacedBrick[]): ReadonlyMap<string, Vec3> {
  const cached = memo.get(bricks);
  if (cached) return cached;
  const byId = new Map(bricks.map((b) => [b.id, b]));
  const out = new Map<string, Vec3>();

  const visit = (b: PlacedBrick): Vec3 => {
    const done = out.get(b.id);
    if (done) return done;
    const deps = b.dependsOn.map((id) => byId.get(id)).filter((d): d is PlacedBrick => d !== undefined);
    const structural = deps.filter((d) => PARTS[d.partId].kind === 'structural');
    let base = ZERO;
    for (const d of structural.length > 0 ? structural : deps) {
      const o = visit(d);
      if (length(o) > length(base)) base = o;
    }
    const extra = Math.max(0, b.explodeDist - dot(base, b.explodeDir));
    const offset = add(base, scale(b.explodeDir, extra));
    out.set(b.id, offset);
    return offset;
  };

  for (const b of bricks) visit(b);
  memo.set(bricks, out);
  return out;
}

/**
 * Position of `b` at explode factor `f` (0 = assembled, 1 = fully exploded).
 * With `bricks` (the blueprint) the offset is hierarchical (see explodeOffsets);
 * without it `b` is treated as a root: pos + explodeDir × explodeDist × f.
 */
export function explodedPos(b: PlacedBrick, f: number, bricks?: readonly PlacedBrick[]): Vec3 {
  const offset = (bricks && explodeOffsets(bricks).get(b.id)) ?? scale(b.explodeDir, b.explodeDist);
  return add(b.pos, scale(offset, f));
}

/** World AABB of all bricks at explode factor f (default 1 = fully exploded). */
export function explodedBounds(bricks: readonly PlacedBrick[], f = 1): { min: Vec3; max: Vec3 } {
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const b of bricks) {
    const e = brickExtent({ ...b, pos: explodedPos(b, f, bricks) });
    for (const k of ['x', 'y', 'z'] as const) {
      min[k] = Math.min(min[k], e.min[k]);
      max[k] = Math.max(max[k], e.max[k]);
    }
  }
  return { min, max };
}
