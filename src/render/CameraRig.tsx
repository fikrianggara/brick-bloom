import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { orbitEnabled } from '../state/selectors';
import { useBloom } from '../state/store';
import { applyView, computeCameraHome, orbitLimits, viewBounds } from './camera';

/** OrbitControls bounded by the blueprint bounds; snaps to cameraHome on load and on R (AC-5, AC-8); off while dragging. */
export function CameraRig() {
  const blueprint = useBloom((s) => s.blueprint);
  const nonce = useBloom((s) => s.cameraResetNonce);
  const enabled = useBloom(orbitEnabled);
  const get = useThree((s) => s.get);
  const controls = useRef<OrbitControlsImpl>(null);

  useLayoutEffect(() => {
    if (!blueprint) return;
    const { camera, size, invalidate } = get();
    const home = computeCameraHome(blueprint, size.width / size.height || 16 / 9);
    applyView(camera, home);
    controls.current?.target.set(home.target.x, home.target.y, home.target.z);
    controls.current?.update();
    invalidate();
  }, [blueprint, nonce, get]);

  if (!blueprint) return null;
  const { minDistance, maxDistance } = orbitLimits(viewBounds(blueprint));
  return <OrbitControls ref={controls} makeDefault enabled={enabled} enableDamping minDistance={minDistance} maxDistance={maxDistance} />;
}
