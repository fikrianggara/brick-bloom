import { ExtrudeGeometry, Shape, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PartDef } from '../../domain/types';
import { studGeometry } from './structural';

const DEPTH = 0.15;
const BEVEL = 0.04;

/** Leaf outline in the XY plane: base at y = 0, pointed tip at y = len, half-width ~hw. */
function leafOutline(hw: number, len: number): Shape {
  const s = new Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(hw * 0.9, len * 0.05, hw * 1.25, len * 0.55, 0, len);
  s.bezierCurveTo(-hw * 1.25, len * 0.55, -hw * 0.9, len * 0.05, 0, 0);
  return s;
}

/** Petal outline: narrow base, widest at ~60% of the length, rounded tip (teardrop). */
function petalOutline(hw: number, len: number): Shape {
  const s = new Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(hw * 0.35, len * 0.05, hw, len * 0.3, hw, len * 0.6);
  s.bezierCurveTo(hw, len * 0.85, hw * 0.55, len, 0, len);
  s.bezierCurveTo(-hw * 0.55, len, -hw, len * 0.85, -hw, len * 0.6);
  s.bezierCurveTo(-hw, len * 0.3, -hw * 0.35, len * 0.05, 0, 0);
  return s;
}

/**
 * Organic part (TRD §4.3): extruded leaf/petal. Local frame matches the domain
 * (parts.ts): origin = center of the base, length along +z, width along x,
 * thickness along +y; the blade is fitted into size. Leaves carry one stud on
 * top at the base; petals are stylized without a visible stud.
 */
export function organicGeometry(part: PartDef): BufferGeometry {
  const petal = part.id.startsWith('petal-');
  const hw = part.size.x / 2 - BEVEL;
  const len = part.size.z - 2 * BEVEL;
  const blade = new ExtrudeGeometry((petal ? petalOutline : leafOutline)(hw, len), {
    depth: DEPTH, bevelEnabled: true, bevelSize: BEVEL, bevelThickness: BEVEL, bevelSegments: 2, curveSegments: 12,
  });
  // Shape y → +z (length), extrusion z → thickness along y.
  blade.rotateX(Math.PI / 2);
  blade.computeBoundingBox();
  const bb = blade.boundingBox!;
  blade.translate(0, -bb.min.y, -bb.min.z);
  // Bevels overshoot the outline slightly; fit exactly into size.x × size.z and at most size.y thick.
  const rawThickness = bb.max.y - bb.min.y;
  const thickness = Math.min(rawThickness, part.size.y);
  blade.scale(part.size.x / (bb.max.x - bb.min.x), thickness / rawThickness, part.size.z / (bb.max.z - bb.min.z));
  if (petal) return blade;
  const stud = part.studs[0]!;
  const merged = mergeGeometries([blade, studGeometry(stud.x, thickness, stud.z).toNonIndexed()]);
  if (!merged) throw new Error(`mergeGeometries failed for ${part.id}`);
  return merged;
}
