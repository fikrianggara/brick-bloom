import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { BackSide, MeshBasicMaterial, Vector3, type BufferGeometry, type Group } from 'three';
import type { PartId } from '../domain/types';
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
/** Outline thickness in world units (inverted hull around the part). */
const OUTLINE = 0.12;

const outlineMaterial = new MeshBasicMaterial({ color: ACCENT, side: BackSide, transparent: true, depthWrite: false });
const hulls = new Map<PartId, BufferGeometry>();
/** The part geometry grown by OUTLINE on every side (about its bounding-box center), cached per part. */
function hullGeometry(partId: PartId): BufferGeometry {
  let g = hulls.get(partId);
  if (!g) {
    g = getGeometry(partId).clone();
    g.computeBoundingBox();
    const c = g.boundingBox!.getCenter(new Vector3());
    const size = g.boundingBox!.getSize(new Vector3());
    g.translate(-c.x, -c.y, -c.z);
    g.scale((size.x + 2 * OUTLINE) / size.x, (size.y + 2 * OUTLINE) / size.y, (size.z + 2 * OUTLINE) / size.z);
    g.translate(c.x, c.y, c.z);
    hulls.set(partId, g);
  }
  return g;
}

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
    const outline = g.getObjectByName('ghost-outline');
    if (outline) outline.visible = f.snapped;
  });

  return (
    <group ref={group} name="ghost" visible={false}>
      <mesh geometry={getGeometry(spec.partId)} material={material} raycast={() => null} renderOrder={2} />
      <mesh name="ghost-outline" geometry={hullGeometry(spec.partId)} material={outlineMaterial} raycast={() => null} renderOrder={1} visible={false} />
    </group>
  );
}
