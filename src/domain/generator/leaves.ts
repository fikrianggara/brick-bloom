import type { PlacedBrick } from '../types';
import { BRICK_H, STUD } from '../units';
import { add, polar, scale } from '../vec';
import { STEM_AXIS, draft, pad2 } from './common';
import { stemY } from './stem';
import type { FlowerParams } from './params';

/** Leaves clip to the side of their stem segment (1-based atStemIndex), tilted up from horizontal. */
export function buildLeaves(p: FlowerParams): PlacedBrick[] {
  return p.leaves.map((leaf, i) => {
    const out = polar(1, leaf.side);
    const segmentMid = { x: STEM_AXIS.x, y: stemY(leaf.atStemIndex) + BRICK_H / 2, z: STEM_AXIS.z };
    return draft({
      id: `leaf-${pad2(i + 1)}`, partId: leaf.part, color: leaf.color,
      pos: add(segmentMid, polar(STUD / 2, leaf.side)),
      rot: { x: -leaf.tilt, y: leaf.side, z: 0 },
      dependsOn: [`stem-${pad2(leaf.atStemIndex)}`],
      insertDir: scale(out, -1), explodeDir: out, explodeDist: 1.5, group: 'leaf',
    });
  });
}
