import type { ColorId, FlowerId } from '../types';

// Generator input — TRD §3.
export interface FlowerParams {
  id: FlowerId;
  name: string;
  base: { part: 'plate-4x4' | 'round-plate-2x2'; color: ColorId };
  stem: { height: number; color: ColorId };
  leaves: Array<{ atStemIndex: number; side: 0 | 90 | 180 | 270; part: 'leaf-2x3' | 'leaf-1x4'; color: ColorId; tilt: number }>;
  head: {
    hub: { color: ColorId };
    layers: Array<{
      count: number;
      part: 'petal-1x2' | 'petal-2x3' | 'petal-cup-2x2';
      color: ColorId;
      radius: number;
      tilt: number;
      phase: number;
      yOffset: number;
    }>;
    center?: { part: 'round-plate-1x1' | 'round-plate-2x2'; color: ColorId; rings: number };
  };
}
