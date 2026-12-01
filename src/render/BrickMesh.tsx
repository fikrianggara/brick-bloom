import type { ThreeEvent } from '@react-three/fiber';
import { explodedPos } from '../domain/explode';
import type { PlacedBrick } from '../domain/types';
import { getGeometry } from './geometry/cache';
import { getMaterial } from './materials';

const RAD = Math.PI / 180;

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
}

/** One brick: shared geometry/material, position = explodedPos (SYSTEM_ARCHITECTURE §5). */
export function BrickMesh({ brick, explode, bricks, onHover }: Props) {
  const p = explodedPos(brick, explode, bricks);
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onHover?.({ brick, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
  };
  return (
    <mesh
      name={brick.id}
      userData={{ brickId: brick.id }}
      geometry={getGeometry(brick.partId)}
      material={getMaterial(brick.color)}
      position={[p.x, p.y, p.z]}
      rotation={[brick.rot.x * RAD, brick.rot.y * RAD, brick.rot.z * RAD, 'YXZ']}
      castShadow
      receiveShadow
      onPointerOver={over}
      onPointerMove={over}
      onPointerOut={() => onHover?.(null)}
    />
  );
}
