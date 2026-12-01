import { MeshStandardMaterial } from 'three';
import { COLORS } from '../domain/colors';
import type { ColorId } from '../domain/types';

const cache = new Map<ColorId, MeshStandardMaterial>();

/** One shared material per palette color (TRD §4.3). */
export function getMaterial(id: ColorId): MeshStandardMaterial {
  let m = cache.get(id);
  if (!m) {
    m = new MeshStandardMaterial({ color: COLORS[id].hex, roughness: 0.35, metalness: 0 });
    cache.set(id, m);
  }
  return m;
}
