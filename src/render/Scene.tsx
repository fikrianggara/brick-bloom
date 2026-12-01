import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useSyncExternalStore } from 'react';
import { getDirector } from '../animation/director';
import { isRemovable } from '../domain/graph';
import { clickBrick } from '../interaction/disassemble';
import { useBloom } from '../state/store';
import { BrickMesh, type HoverInfo } from './BrickMesh';
import { Ghost } from './Ghost';
import { prewarm } from './prewarm';
import { SlotMarkers } from './SlotMarkers';

const NONE: string[] = [];
const noSubscribe = () => () => {};

/** Ids the director is animating; re-renders when that set changes and keeps frames coming while busy. */
function useAnimatingIds(): string[] {
  const director = getDirector();
  const ids = useSyncExternalStore(director?.subscribe ?? noSubscribe, director?.ids ?? (() => NONE));
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { invalidate(); }, [ids, invalidate]);
  useFrame(() => { if (getDirector()?.busy()) invalidate(); });
  return ids;
}

interface Props {
  onHover?: (h: HoverInfo | null) => void;
  /** Brick under the pointer (outlined in DISASSEMBLE when removable). */
  hoverId?: string | null;
}

/** Lights + placed (and still-animating) bricks + BUILD slot markers + drag ghost (TRD §4.3); DISASSEMBLE outline/click (AFD §5). Studio-like environment built locally (no HDR download). */
export function Scene({ onHover, hoverId = null }: Props) {
  const blueprint = useBloom((s) => s.blueprint);
  const placed = useBloom((s) => s.placed);
  const explode = useBloom((s) => s.explode);
  const disassemble = useBloom((s) => s.mode === 'DISASSEMBLE');
  const animating = useAnimatingIds();
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  // TKT-006 polish c: compile every program this flower needs once, before the user interacts.
  useEffect(() => { if (blueprint) void prewarm(gl, blueprint, camera, scene); }, [blueprint, gl, camera, scene]);
  const outlineId = disassemble && blueprint && hoverId && isRemovable(blueprint, placed, hoverId) ? hoverId : null;
  // Outlines builds its mesh imperatively: ask for a frame when the outline moves (frameloop="demand").
  useEffect(() => { invalidate(); }, [outlineId, invalidate]);
  if (!blueprint) return null;
  const { min, max } = blueprint.bounds;
  const span = Math.max(max.x - min.x, max.z - min.z, max.y - min.y);
  const cx = (min.x + max.x) / 2;
  const cz = (min.z + max.z) / 2;

  return (
    <>
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={1} position={[-6, 2, 4]} rotation-y={Math.PI / 3} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={1} position={[6, 2, -4]} rotation-y={-Math.PI / 1.5} scale={[8, 4, 1]} />
      </Environment>
      <ambientLight intensity={0.15} />
      <directionalLight
        castShadow
        intensity={1.6}
        position={[cx + span * 0.6, max.y + span * 0.6, cz + span * 0.8]}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-far={span * 4}
        shadow-bias={-0.0005}
      />
      {/* Soft fill from the opposite side so the shadowed side of the stem keeps some form. */}
      <directionalLight intensity={0.45} position={[cx - span * 0.8, max.y * 0.6, cz - span * 0.6]} />
      <ContactShadows position={[cx, min.y - 0.001, cz]} scale={span * 1.5} opacity={0.5} blur={2.4} far={span} />
      {blueprint.bricks
        .filter((b) => placed.has(b.id) || animating.includes(b.id))
        .map((b) => (
          <BrickMesh
            key={b.id} brick={b} explode={explode} bricks={blueprint.bricks} onHover={onHover}
            onPick={disassemble ? clickBrick : undefined} outlined={b.id === outlineId}
          />
        ))}
      <SlotMarkers />
      <Ghost />
    </>
  );
}
