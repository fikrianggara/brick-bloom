import { ExtrudeGeometry, Shape, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PartDef } from '../../domain/types';
import { studGeometry } from './structural';

const DEPTH = 0.15;
const BEVEL = 0.04;

/**
 * Leaf/petal outline in the XY plane: base at y = 0, tip at y = len, max
 * half-width `hw`. Inset by the bevel so the bevelled solid stays within size.
 */
function outline(hw: number, len: number): Shape {
  const s = new Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(hw * 0.9, len * 0.05, hw * 1.25, len * 0.55, 0, len);
  s.bezierCurveTo(-hw * 1.25, len * 0.55, -hw * 0.9, len * 0.05, 0, 0);
  return s;
}

/**
 * Organic part (TRD §4.3): extruded leaf/petal + one stud at the base.
 * Local frame matches the domain (parts.ts): origin = center of the base,
 * length along +z, width along x, thickness along +y.
 */
export function organicGeometry(part: PartDef): BufferGeometry {
  const hw = part.size.x / 2 - BEVEL;
  const len = part.size.z - 2 * BEVEL;
  const blade = new ExtrudeGeometry(outline(hw, len), {
    depth: DEPTH, bevelEnabled: true, bevelSize: BEVEL, bevelThickness: BEVEL, bevelSegments: 2, curveSegments: 12,
  });
  // Shape y → +z (length), extrusion z → +y (thickness); then sit on y = 0 with the base at z = 0.
  blade.rotateX(Math.PI / 2);
  blade.computeBoundingBox();
  const bb = blade.boundingBox!;
  // Bevels overshoot the outline slightly at the pointed tip; fit exactly into size.x × size.z.
  blade.translate(0, -bb.min.y, -bb.min.z);
  blade.scale(part.size.x / (bb.max.x - bb.min.x), 1, part.size.z / (bb.max.z - bb.min.z));
  const thickness = bb.max.y - bb.min.y;
  const stud = part.studs[0]!;
  const merged = mergeGeometries([blade, studGeometry(stud.x, thickness, stud.z).toNonIndexed()]);
  if (!merged) throw new Error(`mergeGeometries failed for ${part.id}`);
  return merged;
}
