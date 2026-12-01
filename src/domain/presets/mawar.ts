import type { FlowerParams } from '../generator/params';

// TRD §3.1 — Mawar, tuned in TKT-006 so V07 passes (see TKT-006 report).
export const mawar: FlowerParams = {
  id: 'mawar',
  name: 'Mawar',
  base: { part: 'plate-4x4', color: 'terracotta' },
  stem: { height: 9, color: 'dark-green' },
  leaves: [
    { atStemIndex: 3, side: 0, part: 'leaf-2x3', color: 'dark-green', tilt: 35 },
    { atStemIndex: 6, side: 180, part: 'leaf-2x3', color: 'dark-green', tilt: 35 },
  ],
  head: {
    hub: { color: 'red' },
    layers: [
      { count: 3, part: 'petal-cup-2x2', color: 'red', radius: 0.2, tilt: 80, phase: 0, yOffset: 1 },
      { count: 5, part: 'petal-cup-2x2', color: 'red', radius: 0.95, tilt: 100, phase: 36, yOffset: -3 },
    ],
    center: { part: 'round-plate-2x2', color: 'red', rings: 2 },
  },
};
