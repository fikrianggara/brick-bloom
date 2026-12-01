import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { useBloom } from '../state/store';
import { BrickMesh, type HoverInfo } from './BrickMesh';

interface Props {
  onHover?: (h: HoverInfo | null) => void;
}

/** Lights + placed bricks (TRD §4.3). Studio-like environment built locally (no HDR download). */
export function Scene({ onHover }: Props) {
  const blueprint = useBloom((s) => s.blueprint);
  const placed = useBloom((s) => s.placed);
  const explode = useBloom((s) => s.explode);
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
        .filter((b) => placed.has(b.id))
        .map((b) => <BrickMesh key={b.id} brick={b} explode={explode} bricks={blueprint.bricks} onHover={onHover} />)}
    </>
  );
}
