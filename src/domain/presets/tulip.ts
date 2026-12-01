import type { FlowerParams } from '../generator/params';

// TRD §3.1 — Tulip, tuned in TKT-006 so V07 passes (see TKT-006 report).
export const tulip: FlowerParams = {
  id: 'tulip',
  name: 'Tulip',
  base: { part: 'plate-4x4', color: 'terracotta' },
  stem: { height: 10, color: 'leaf-green' },
  leaves: [
    { atStemIndex: 1, side: 90, part: 'leaf-2x3', color: 'leaf-green', tilt: 70 },
    { atStemIndex: 4, side: 270, part: 'leaf-2x3', color: 'leaf-green', tilt: 70 },
  ],
  head: {
    hub: { color: 'magenta' },
    layers: [
      { count: 3, part: 'petal-cup-2x2', color: 'magenta', radius: 0.15, tilt: 75, phase: 0, yOffset: 0 },
      { count: 3, part: 'petal-cup-2x2', color: 'magenta', radius: 0.35, tilt: 60, phase: 60, yOffset: -3 },
    ],
    center: { part: 'round-plate-2x2', color: 'magenta', rings: 3 },
  },
};
