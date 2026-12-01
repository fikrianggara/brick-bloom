import type { FlowerParams } from '../generator/params';

// TRD §3.1 — Matahari, tuned in TKT-006 so V06/V07 pass (see TKT-006 report).
export const matahari: FlowerParams = {
  id: 'matahari',
  name: 'Matahari',
  base: { part: 'plate-4x4', color: 'terracotta' },
  stem: { height: 12, color: 'leaf-green' },
  leaves: [
    { atStemIndex: 3, side: 0, part: 'leaf-2x3', color: 'leaf-green', tilt: 20 },
    { atStemIndex: 6, side: 180, part: 'leaf-2x3', color: 'leaf-green', tilt: 20 },
    { atStemIndex: 9, side: 90, part: 'leaf-2x3', color: 'leaf-green', tilt: 20 },
  ],
  head: {
    hub: { color: 'brown' },
    layers: [
      { count: 14, part: 'petal-1x2', color: 'yellow', radius: 1.35, tilt: 15, phase: 0, yOffset: 0 },
      { count: 14, part: 'petal-1x2', color: 'orange', radius: 1.35, tilt: 5, phase: 12.86, yOffset: -3 },
    ],
    center: { part: 'round-plate-1x1', color: 'brown', rings: 2 },
  },
};
