import { BoxGeometry, CylinderGeometry, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PartDef } from '../../domain/types';
import { SEAM, STUD_H, STUD_R } from '../../domain/units';

const ROUND = /^(round-|hub-)/;

/** One stud standing on `y`, centered at local (x, z). */
export function studGeometry(x: number, y: number, z: number): BufferGeometry {
  return new CylinderGeometry(STUD_R, STUD_R, STUD_H, 16).translate(x, y + STUD_H / 2, z);
}

/**
 * Structural part (TRD §4.3): body (box, or cylinder for round parts) + studs,
 * shrunk by SEAM per side. Origin = center of the bottom face (PlacedBrick.pos).
 */
export function structuralGeometry(part: PartDef): BufferGeometry {
  const w = part.size.x - 2 * SEAM;
  const h = part.size.y - 2 * SEAM;
  const d = part.size.z - 2 * SEAM;
  const body = ROUND.test(part.id)
    ? new CylinderGeometry(w / 2, w / 2, h, 32)
    : new BoxGeometry(w, h, d);
  body.translate(0, SEAM + h / 2, 0);
  const top = SEAM + h;
  const merged = mergeGeometries([body, ...part.studs.map((s) => studGeometry(s.x, top, s.z))]);
  if (!merged) throw new Error(`mergeGeometries failed for ${part.id}`);
  return merged;
}
