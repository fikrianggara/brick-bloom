import { Canvas, type CanvasProps } from '@react-three/fiber';
import type { HoverInfo } from './BrickMesh';
import { CAMERA_FOV } from './camera';
import { CameraRig } from './CameraRig';
import { Scene } from './Scene';

export type { HoverInfo };

/** Canvas config: render on demand only (SYSTEM_ARCHITECTURE §5, AC-8). */
export const CANVAS_PROPS = {
  frameloop: 'demand',
  // 'percentage' = PCFShadowMap. three r187 dropped PCFSoft and only downgrades at the first shadow
  // render, so `true` made the prewarm compile BASIC-shadow programs that never matched (TKT-006 polish c).
  shadows: 'percentage',
  dpr: [1, 2],
  camera: { fov: CAMERA_FOV, near: 0.1, far: 500 },
} satisfies Omit<CanvasProps, 'children'>;

const BG = '#0E0F11';

export function Stage({ onHover, hoverId }: { onHover?: (h: HoverInfo | null) => void; hoverId?: string | null }) {
  return (
    <Canvas {...CANVAS_PROPS} aria-label="Tampilan 3D bunga">
      <color attach="background" args={[BG]} />
      <Scene onHover={onHover} hoverId={hoverId} />
      <CameraRig />
    </Canvas>
  );
}
