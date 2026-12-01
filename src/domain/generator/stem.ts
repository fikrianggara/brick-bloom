import type { PlacedBrick } from '../types';
import { BRICK_H, PLATE_H } from '../units';
import { DOWN, HEAD_AXIS, NO_ROT, STEM_AXIS, UP, draft, pad2 } from './common';
import type { FlowerParams } from './params';

export function buildBase(p: FlowerParams): PlacedBrick {
  return draft({
    id: 'base-01', partId: p.base.part, color: p.base.color,
    pos: { x: HEAD_AXIS.x, y: 0, z: HEAD_AXIS.z }, rot: NO_ROT,
    dependsOn: [], insertDir: DOWN, explodeDir: UP, group: 'base',
  });
}

/** y of the bottom of stem segment i (1-based), sitting on the base plate. */
export const stemY = (i: number) => PLATE_H + (i - 1) * BRICK_H;

/** Round 1x1 bricks stacked on the base; each depends on the one below. */
export function buildStem(p: FlowerParams): PlacedBrick[] {
  const out: PlacedBrick[] = [];
  for (let i = 1; i <= p.stem.height; i++) {
    out.push(draft({
      id: `stem-${pad2(i)}`, partId: 'round-brick-1x1', color: p.stem.color,
      pos: { x: STEM_AXIS.x, y: stemY(i), z: STEM_AXIS.z }, rot: NO_ROT,
      dependsOn: [i === 1 ? 'base-01' : `stem-${pad2(i - 1)}`],
      insertDir: DOWN, explodeDir: UP, group: 'stem',
    }));
  }
  return out;
}

/**
 * Step of stem segment i (1-based): one brick per step.
 * TRD §4.1 asks to group 3 stem bricks per step after the third, but each stem
 * brick depends on the one directly below and V04 requires step(b) > step(dep)
 * strictly, so grouping would always fail validation. Spec conflict reported.
 */
export function stemStep(i: number): number {
  return 1 + i;
}
