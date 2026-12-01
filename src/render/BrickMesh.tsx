import { Outlines } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { Mesh, MeshStandardMaterial } from 'three';
import { getDirector } from '../animation/director';
import { explodedPos } from '../domain/explode';
import type { PlacedBrick } from '../domain/types';
import { getGeometry } from './geometry/cache';
import { getMaterial } from './materials';

const RAD = Math.PI / 180;
/** --warn: removable brick in DISASSEMBLE (SYSTEM_ARCHITECTURE §6). */
export const WARN = '#F0A35E';
/** Pointer travel (px) above which a click is an orbit drag, not a pick. */
const CLICK_SLOP_PX = 4;

export interface HoverInfo {
  brick: PlacedBrick;
  x: number;
  y: number;
}

interface Props {
  brick: PlacedBrick;
  explode: number;
  /** Blueprint bricks, for the hierarchical explode offset. */
  bricks?: readonly PlacedBrick[];
  onHover?: (h: HoverInfo | null) => void;
  /** Click (not an orbit drag) on this brick. */
  onPick?: (id: string) => void;
  /** Warn outline (hovered removable brick in DISASSEMBLE). */
  outlined?: boolean;
}

/**
 * One brick: shared geometry/material, position = explodedPos (SYSTEM_ARCHITECTURE §5).
 * While the director animates it, the transform (and a per-mesh fading material) comes from the director.
 */
export function BrickMesh({ brick, explode, bricks, onHover, onPick, outlined = false }: Props) {
  const p = explodedPos(brick, explode, bricks);
  const ref = useRef<Mesh>(null);
  const animating = useRef(false);
  const fade = useRef<MeshStandardMaterial | null>(null);
  const base = getMaterial(brick.color);

  useEffect(() => () => fade.current?.dispose(), []);

  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const a = getDirector()?.get(brick.id);
    if (a) {
      m.position.set(a.x, a.y, a.z);
      if (a.opacity < 1) {
        if (!fade.current) {
          fade.current = base.clone();
          fade.current.transparent = true;
        }
        fade.current.opacity = a.opacity;
        m.material = fade.current;
      } else {
        m.material = base;
      }
      animating.current = true;
    } else if (animating.current) {
      m.position.set(p.x, p.y, p.z);
      m.material = base;
      animating.current = false;
    }
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onHover?.({ brick, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta <= CLICK_SLOP_PX) onPick?.(brick.id);
  };
  return (
    <mesh
      ref={ref}
      name={brick.id}
      userData={{ brickId: brick.id }}
      geometry={getGeometry(brick.partId)}
      material={base}
      position={[p.x, p.y, p.z]}
      rotation={[brick.rot.x * RAD, brick.rot.y * RAD, brick.rot.z * RAD, 'YXZ']}
      castShadow
      receiveShadow
      onPointerOver={over}
      onPointerMove={over}
      onPointerOut={() => onHover?.(null)}
      onClick={onPick && click}
    >
      {/* drei 10.7.9 Outlines: with the default screenspace={false} the shader offsets in drawing-buffer pixels. */}
      {outlined && <Outlines userData={{ outline: true }} color={WARN} toneMapped={false} thickness={4} />}
    </mesh>
  );
}
