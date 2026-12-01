import { COLORS } from './colors';
import { freeSphere, gridBox, footprint } from './extent';
import { PARTS } from './parts';
import type { Blueprint, PlacedBrick, Vec3 } from './types';
import { EPS, PLATE_H, SEAM } from './units';
import { distance, length } from './vec';

export type ValidationCode = 'V01' | 'V02' | 'V03' | 'V04' | 'V05' | 'V06' | 'V07' | 'V08' | 'V09';

export interface ValidationIssue {
  code: ValidationCode;
  brickId?: string;
  message: string;
}

export const MAX_BRICKS = 400;
/** V07: free parts may overlap by up to 15% of their bounding-sphere radii (stylized). */
export const FREE_TOLERANCE = 0.15;

const isInt = (v: number) => Math.abs(v - Math.round(v)) < EPS;
const isUnit = (v: Vec3) => Math.abs(length(v) - 1) < EPS;

/** TRD §4.1 validator rules V01–V09. Empty array = valid. */
export function validateBlueprint(bp: Blueprint): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (code: ValidationCode, brickId: string | undefined, message: string) =>
    issues.push({ code, brickId, message });
  const byId = new Map<string, PlacedBrick>();

  for (const b of bp.bricks) {
    // V01 catalog
    if (!(b.partId in PARTS)) add('V01', b.id, `unknown partId "${b.partId}"`);
    if (!(b.color in COLORS)) add('V01', b.id, `unknown color "${b.color}"`);
    // V02 unique ids
    if (byId.has(b.id)) add('V02', b.id, `duplicate id "${b.id}"`);
    else byId.set(b.id, b);
    // V09 unit vectors
    if (!isUnit(b.insertDir)) add('V09', b.id, 'insertDir is not a unit vector');
    if (!isUnit(b.explodeDir)) add('V09', b.id, 'explodeDir is not a unit vector');
  }

  for (const b of bp.bricks) {
    // V05 roots only at step 1
    if (b.dependsOn.length === 0 && b.step !== 1) add('V05', b.id, `empty dependsOn at step ${b.step}`);
    for (const d of b.dependsOn) {
      const dep = byId.get(d);
      // V03 references exist
      if (!dep) add('V03', b.id, `dependsOn unknown id "${d}"`);
      // V04 step ordering
      else if (!(b.step > dep.step)) add('V04', b.id, `step ${b.step} not after dependency "${d}" (step ${dep.step})`);
    }
  }

  // V03 acyclic (DFS over known references)
  const state = new Map<string, 1 | 2>(); // 1 = visiting, 2 = done
  const visit = (id: string): boolean => {
    const s = state.get(id);
    if (s === 2) return false;
    if (s === 1) return true;
    state.set(id, 1);
    const cyclic = (byId.get(id)?.dependsOn ?? []).some((d) => byId.has(d) && visit(d));
    state.set(id, 2);
    return cyclic;
  };
  for (const id of byId.keys()) {
    if (!state.has(id) && visit(id)) add('V03', id, 'dependency cycle');
  }

  const known = bp.bricks.filter((b) => b.partId in PARTS);
  const grid = known.filter((b) => PARTS[b.partId].placement === 'grid');
  const free = known.filter((b) => PARTS[b.partId].placement === 'free');

  // V06 grid invariant (TRD §2)
  for (const b of grid) {
    const { w, d } = footprint(b);
    const aligned = isInt(b.pos.x - (w - 1) / 2) && isInt(b.pos.z - (d - 1) / 2) && isInt(b.pos.y / PLATE_H);
    const rotOk = isInt(b.rot.y / 90) && Math.abs(b.rot.x) < EPS && Math.abs(b.rot.z) < EPS;
    if (!aligned) add('V06', b.id, 'position is off the stud/plate grid');
    if (!rotOk) add('V06', b.id, 'grid part rotation must be a multiple of 90° about Y only');
  }

  // V07 collisions: AABB (SEAM-shrunk) between grid parts, bounding spheres between free parts
  const boxes = grid.map((b) => ({ id: b.id, box: gridBox(b, SEAM) }));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!.box;
      const c = boxes[j]!.box;
      const overlap = (['x', 'y', 'z'] as const).every((k) => a.min[k] < c.max[k] - EPS && c.min[k] < a.max[k] - EPS);
      if (overlap) add('V07', boxes[j]!.id, `collides with "${boxes[i]!.id}"`);
    }
  }
  const spheres = free.map((b) => ({ id: b.id, ...freeSphere(b) }));
  for (let i = 0; i < spheres.length; i++) {
    for (let j = i + 1; j < spheres.length; j++) {
      const a = spheres[i]!;
      const c = spheres[j]!;
      if (distance(a.center, c.center) < (a.radius + c.radius) * (1 - FREE_TOLERANCE)) {
        add('V07', c.id, `collides with "${a.id}"`);
      }
    }
  }

  // V08 size budget (NFR-02)
  if (bp.bricks.length > MAX_BRICKS) add('V08', undefined, `${bp.bricks.length} bricks exceeds ${MAX_BRICKS}`);

  return issues;
}
