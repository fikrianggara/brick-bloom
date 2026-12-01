import type { PlacedBrick, Vec3 } from '../types';

export const UP: Vec3 = { x: 0, y: 1, z: 0 };
export const DOWN: Vec3 = { x: 0, y: -1, z: 0 };
export const NO_ROT: Vec3 = { x: 0, y: 0, z: 0 };

/** Stem axis (1x1 studs sit on integer coordinates). */
export const STEM_AXIS = { x: 0, z: 0 };
/** Axis of 2x2 / 4x4 parts stacked over the stem (half-stud offset by the grid invariant, TRD §2). */
export const HEAD_AXIS = { x: 0.5, z: 0.5 };

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** Draft brick: step and structural explodeDist are finalized by buildFlower. */
export function draft(b: Omit<PlacedBrick, 'step' | 'explodeDist'> & { explodeDist?: number }): PlacedBrick {
  return { ...b, step: 0, explodeDist: b.explodeDist ?? 0 };
}
