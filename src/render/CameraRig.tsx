import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { prefersReducedMotion } from '../animation/director';
import { orbitEnabled } from '../state/selectors';
import { useBloom } from '../state/store';
import { applyView, CAMERA_FOV, computeCameraHome, orbitLimits, type View } from './camera';

/** Exponential approach rate of the explode reframe (1/s). */
const REFRAME_RATE = 8;
const v3 = (v: { x: number; y: number; z: number }) => new Vector3(v.x, v.y, v.z);

/**
 * OrbitControls bounded by the blueprint bounds; snaps to cameraHome on load and on R (AC-5, AC-8);
 * off while dragging. Exploding reframes smoothly, keeping the current orbit angle (TKT-006 polish e).
 */
export function CameraRig() {
  const blueprint = useBloom((s) => s.blueprint);
  const nonce = useBloom((s) => s.cameraResetNonce);
  const explode = useBloom((s) => s.explode);
  const enabled = useBloom(orbitEnabled);
  const get = useThree((s) => s.get);
  const controls = useRef<OrbitControlsImpl>(null);
  const goal = useRef<View | null>(null);

  useLayoutEffect(() => {
    if (!blueprint) return;
    const { camera, size, invalidate } = get();
    const home = computeCameraHome(blueprint, size.width / size.height || 16 / 9, useBloom.getState().explode);
    applyView(camera, home);
    controls.current?.target.set(home.target.x, home.target.y, home.target.z);
    controls.current?.update();
    goal.current = null;
    invalidate();
  }, [blueprint, nonce, get]);

  useEffect(() => {
    const ctl = controls.current;
    if (!blueprint || !ctl) return;
    const { camera, size, invalidate } = get();
    const dir = camera.position.clone().sub(ctl.target);
    const view = computeCameraHome(blueprint, size.width / size.height || 16 / 9, explode, CAMERA_FOV, dir);
    if (prefersReducedMotion()) {
      applyView(camera, view);
      ctl.target.copy(v3(view.target));
      ctl.update();
    } else {
      goal.current = view;
    }
    invalidate();
  }, [explode, blueprint, get]);

  useFrame((s, dt) => {
    const g = goal.current;
    const ctl = controls.current;
    if (!g || !ctl) return;
    const k = 1 - Math.exp(-dt * REFRAME_RATE);
    s.camera.position.lerp(v3(g.position), k);
    ctl.target.lerp(v3(g.target), k);
    if (s.camera.position.distanceTo(v3(g.position)) < 1e-3 && ctl.target.distanceTo(v3(g.target)) < 1e-3) {
      s.camera.position.copy(v3(g.position));
      ctl.target.copy(v3(g.target));
      goal.current = null;
    }
    ctl.update();
    s.invalidate();
  });

  if (!blueprint) return null;
  const { minDistance, maxDistance } = orbitLimits(blueprint);
  return <OrbitControls ref={controls} makeDefault enabled={enabled} enableDamping minDistance={minDistance} maxDistance={maxDistance} />;
}
