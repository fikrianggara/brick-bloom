import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MeshBasicMaterial, type Mesh } from 'three';
import { explodedPos } from '../domain/explode';
import type { PlacedBrick } from '../domain/types';
import { activeStepRemaining } from '../state/selectors';
import { useBloom } from '../state/store';
import { getGeometry } from './geometry/cache';

const RAD = Math.PI / 180;
const ACCENT = '#7C9CFF';
export const SLOT_OPACITY = 0.15;

/** Shared slot material: transparent wireframe (TRD §4.3). */
const slotMaterial = new MeshBasicMaterial({ color: ACCENT, wireframe: true, transparent: true, opacity: SLOT_OPACITY, depthWrite: false });

/** Slot markers for the unplaced bricks of the active step, BUILD only (AC-10). */
export function SlotMarkers() {
  const blueprint = useBloom((s) => s.blueprint);
  const placed = useBloom((s) => s.placed);
  const mode = useBloom((s) => s.mode);
  const explode = useBloom((s) => s.explode);
  const hintId = useBloom((s) => s.hintId);
  if (!blueprint || mode !== 'BUILD') return null;
  return activeStepRemaining(blueprint, placed).map((b) => (
    <SlotMarker key={b.id} brick={b} explode={explode} bricks={blueprint.bricks} hint={b.id === hintId} />
  ));
}

function SlotMarker({ brick, explode, bricks, hint }: { brick: PlacedBrick; explode: number; bricks: readonly PlacedBrick[]; hint: boolean }) {
  const p = explodedPos(brick, explode, bricks);
  const ref = useRef<Mesh>(null);
  // The hinted slot gets its own solid, pulsing material (FR-27).
  const hintMaterial = useMemo(
    () => (hint ? new MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.5, depthWrite: false }) : null),
    [hint],
  );
  useEffect(() => () => hintMaterial?.dispose(), [hintMaterial]);

  useFrame(({ clock, invalidate }) => {
    if (!hintMaterial || !ref.current) return;
    const k = 0.5 + 0.5 * Math.sin(clock.elapsedTime * Math.PI * 4); // 2 Hz
    hintMaterial.opacity = 0.3 + 0.5 * k;
    ref.current.scale.setScalar(1 + 0.08 * k);
    invalidate();
  });

  return (
    <mesh
      ref={ref}
      userData={{ slotId: brick.id, hint }}
      geometry={getGeometry(brick.partId)}
      material={hintMaterial ?? slotMaterial}
      position={[p.x, p.y, p.z]}
      rotation={[brick.rot.x * RAD, brick.rot.y * RAD, brick.rot.z * RAD, 'YXZ']}
      raycast={() => null}
    />
  );
}
