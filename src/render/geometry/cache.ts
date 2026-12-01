import type { BufferGeometry } from 'three';
import { PARTS } from '../../domain/parts';
import type { PartId } from '../../domain/types';
import { organicGeometry } from './organic';
import { structuralGeometry } from './structural';

const cache = new Map<PartId, BufferGeometry>();

/** Procedural geometry for a part, built once and shared (TRD §4.3). */
export function getGeometry(id: PartId): BufferGeometry {
  let g = cache.get(id);
  if (!g) {
    const part = PARTS[id];
    g = part.kind === 'structural' ? structuralGeometry(part) : organicGeometry(part);
    cache.set(id, g);
  }
  return g;
}
