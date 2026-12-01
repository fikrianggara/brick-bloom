import { Edges } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { Group, Mesh } from 'three';
import {
  ghostFrame, ghostSpec, resetDrag, setViewProvider, subscribeGhost, type GhostSpec,
} from '../interaction/dragController';
import { brickById } from '../state/selectors';
import { useBloom } from '../state/store';
import { getGeometry } from './geometry/cache';
import { getMaterial } from './materials';

const RAD = Math.PI / 180;
const ACCENT = '#7C9CFF';
export const GHOST_OPACITY = 0.6;

/** Registers the canvas camera + rect with the drag controller and draws the ghost (FR-22). */
export function Ghost() {
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const spec = useSyncExternalStore(subscribeGhost, ghostSpec);

  useEffect(() => {
    setViewProvider(() => {
      const { camera, gl } = get();
      const r = gl.domElement.getBoundingClientRect();
      return { camera, rect: { left: r.left, top: r.top, width: r.width, height: r.height } };
    });
    return () => { setViewProvider(null); resetDrag(); };
  }, [get]);

  useEffect(() => { invalidate(); }, [spec, invalidate]);

  return spec ? <GhostMesh key={`${spec.partId}|${spec.color}`} spec={spec} /> : null;
}

function GhostMesh({ spec }: { spec: GhostSpec }) {
  const group = useRef<Group>(null);
  const mesh = useRef<Mesh>(null);
  const material = useMemo(() => {
    const m = getMaterial(spec.color).clone();
    m.transparent = true;
    m.opacity = GHOST_OPACITY;
    m.depthWrite = false;
    return m;
  }, [spec.color]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ invalidate }) => {
    const g = group.current;
    if (!g) return;
    invalidate(); // keep frames coming while the ghost exists (frameloop="demand")
    const f = ghostFrame(performance.now());
    if (!f || !f.pos) {
      g.visible = false;
      return;
    }
    g.visible = true;
    g.position.set(f.pos.x, f.pos.y, f.pos.z);
    const bp = useBloom.getState().blueprint;
    const ref = f.refId && bp ? brickById(bp, f.refId) : undefined;
    if (ref) g.rotation.set(ref.rot.x * RAD, ref.rot.y * RAD, ref.rot.z * RAD, 'YXZ');
    material.opacity = GHOST_OPACITY * f.opacity;
    g.userData.snapped = f.snapped;
    const edges = g.getObjectByName('ghost-outline');
    if (edges) edges.visible = f.snapped;
  });

  return (
    <group ref={group} name="ghost" visible={false}>
      <mesh ref={mesh} geometry={getGeometry(spec.partId)} material={material} raycast={() => null} renderOrder={2}>
        <Edges name="ghost-outline" color={ACCENT} lineWidth={2} threshold={20} visible={false} />
      </mesh>
    </group>
  );
}
