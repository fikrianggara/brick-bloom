import type { FlowerParams } from '../generator/params';

// TRD §3.1 — Aster (25 bricks).
export const aster: FlowerParams = {
  id: 'aster',
  name: 'Aster',
  base: { part: 'plate-4x4', color: 'terracotta' },
  stem: { height: 8, color: 'dark-green' },
  leaves: [
    { atStemIndex: 2, side: 0, part: 'leaf-1x4', color: 'dark-green', tilt: 30 },
    { atStemIndex: 5, side: 180, part: 'leaf-1x4', color: 'dark-green', tilt: 30 },
  ],
  head: {
    hub: { color: 'yellow' },
    layers: [{ count: 12, part: 'petal-1x2', color: 'white', radius: 1.0, tilt: 10, phase: 0, yOffset: 0 }],
    center: { part: 'round-plate-1x1', color: 'yellow', rings: 2 },
  },
};
