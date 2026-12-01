import { BRICK_H, PLATE_H } from './units';
import type { PartDef, PartId } from './types';

/** Stud centers for a w x d footprint, local to the part center. */
function grid(w: number, d: number): Array<{ x: number; z: number }> {
  const studs: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < d; j++) studs.push({ x: i - (w - 1) / 2, z: j - (d - 1) / 2 });
  }
  return studs;
}

function structural(id: PartId, label: string, w: number, h: number, d: number): PartDef {
  return { id, label, kind: 'structural', size: { x: w, y: h, z: d }, studs: grid(w, d), placement: 'grid' };
}

/**
 * Organic parts: local frame has the base (pangkal) at the origin, the part
 * extends along +z (length), width along x, thickness along y. One stud near
 * the base. Petals use a 0.7 stylized scale (see generator/head.ts).
 */
function organic(id: PartId, label: string, w: number, h: number, d: number): PartDef {
  return { id, label, kind: 'organic', size: { x: w, y: h, z: d }, studs: [{ x: 0, z: Math.min(0.5, d / 4) }], placement: 'free' };
}

export const PARTS: Record<PartId, PartDef> = {
  'plate-1x1': structural('plate-1x1', 'Plate 1×1', 1, PLATE_H, 1),
  'plate-1x2': structural('plate-1x2', 'Plate 1×2', 1, PLATE_H, 2),
  'plate-2x2': structural('plate-2x2', 'Plate 2×2', 2, PLATE_H, 2),
  'plate-4x4': structural('plate-4x4', 'Plate 4×4', 4, PLATE_H, 4),
  'brick-1x1': structural('brick-1x1', 'Bata 1×1', 1, BRICK_H, 1),
  'brick-2x2': structural('brick-2x2', 'Bata 2×2', 2, BRICK_H, 2),
  'round-plate-1x1': structural('round-plate-1x1', 'Plate bulat 1×1', 1, PLATE_H, 1),
  'round-plate-2x2': structural('round-plate-2x2', 'Plate bulat 2×2', 2, PLATE_H, 2),
  'round-brick-1x1': structural('round-brick-1x1', 'Bata bulat 1×1', 1, BRICK_H, 1),
  'round-brick-2x2': structural('round-brick-2x2', 'Bata bulat 2×2', 2, BRICK_H, 2),
  'hub-2x2': structural('hub-2x2', 'Hub kelopak 2×2', 2, BRICK_H, 2),
  'leaf-2x3': organic('leaf-2x3', 'Daun 2×3', 2, 0.2, 3),
  'leaf-1x4': organic('leaf-1x4', 'Daun 1×4', 1, 0.2, 4),
  'petal-1x2': organic('petal-1x2', 'Kelopak 1×2', 0.7, 0.15, 1.4),
  'petal-2x3': organic('petal-2x3', 'Kelopak 2×3', 1.4, 0.15, 2.1),
  'petal-cup-2x2': organic('petal-cup-2x2', 'Kelopak mangkuk 2×2', 1.4, 0.6, 1.4),
};

export const PART_IDS = Object.keys(PARTS) as PartId[];
