import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape } from 'three';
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

const CUP_T = 0.12;
const CUP_U = 12;
const CUP_V = 20;

/**
 * Cupped tulip petal (TKT-006): a tessellated teardrop shell whose sides curl up (+y, the
 * inner side once tilted) by size.y − thickness. Same frame as the other organic parts.
 */
function cupGeometry(part: PartDef): BufferGeometry {
  const hw = part.size.x / 2;
  const len = part.size.z;
  const rise = part.size.y - CUP_T;
  // Teardrop half-width: narrow base, widest at 60% of the length, rounded tip.
  const width = (v: number) => hw * Math.sin(Math.PI * v ** 1.36) ** 0.6;
  const top: number[] = [];
  const bottom: number[] = [];
  for (let j = 0; j <= CUP_V; j++) {
    const v = j / CUP_V;
    for (let i = 0; i <= CUP_U; i++) {
      const u = (i / CUP_U) * 2 - 1;
      const x = u * width(v);
      const y = rise * u * u;
      top.push(x, y + CUP_T, v * len);
      bottom.push(x, y, v * len);
    }
  }
  const at = (i: number, j: number) => j * (CUP_U + 1) + i;
  const up: number[] = [];
  const down: number[] = [];
  for (let j = 0; j < CUP_V; j++) {
    for (let i = 0; i < CUP_U; i++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
      up.push(a, c, b, b, c, d);
      down.push(a, b, c, b, d, c);
    }
  }
  const surface = (pos: number[], index: number[]) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  // Rim walls along both long edges (flat-shaded strips).
  const wall: number[] = [];
  const wallIndex: number[] = [];
  for (const [i, sign] of [[CUP_U, 1], [0, -1]] as const) {
    for (let j = 0; j < CUP_V; j++) {
      const n = wall.length / 3;
      const b0 = at(i, j) * 3;
      const b1 = at(i, j + 1) * 3;
      wall.push(...bottom.slice(b0, b0 + 3), ...top.slice(b0, b0 + 3), ...bottom.slice(b1, b1 + 3), ...top.slice(b1, b1 + 3));
      if (sign > 0) wallIndex.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
      else wallIndex.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
  }
  const merged = mergeGeometries([surface(top, up), surface(bottom, down), surface(wall, wallIndex)]);
  if (!merged) throw new Error(`mergeGeometries failed for ${part.id}`);
  return merged;
}

/**
 * Organic part (TRD §4.3): extruded leaf/petal. Local frame matches the domain
 * (parts.ts): origin = center of the base, length along +z, width along x,
 * thickness along +y; the blade is fitted into size. Leaves carry one stud on
 * top at the base; petals are stylized without a visible stud.
 */
export function organicGeometry(part: PartDef): BufferGeometry {
  if (part.id === 'petal-cup-2x2') return cupGeometry(part);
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
