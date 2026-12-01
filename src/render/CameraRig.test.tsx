// @vitest-environment jsdom
import { useThree, type RootState } from '@react-three/fiber';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { act } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useBloom } from '../state/store';
import { computeCameraHome, orbitLimits, viewBounds } from './camera';
import { CameraRig } from './CameraRig';

beforeEach(() => {
  useBloom.getState().selectFlower('aster');
});

let state: RootState;
function Probe() {
  state = useThree();
  return null;
}
const mount = () => ReactThreeTestRenderer.create(<><CameraRig /><Probe /></>, { width: 1600, height: 900 });

const aspectOf = (s: { width: number; height: number }) => s.width / s.height;

describe('TKT-002 AC-5: R returns the camera to cameraHome', () => {
  it('starts at cameraHome and resetCamera() restores it after orbiting', async () => {
    const r = await mount();
    const { camera, size } = state;
    const home = computeCameraHome(useBloom.getState().blueprint!, aspectOf(size));
    expect(camera.position.x).toBeCloseTo(home.position.x);
    expect(camera.position.z).toBeCloseTo(home.position.z);
    camera.position.set(30, 1, -20);
    await act(async () => useBloom.getState().resetCamera());
    expect(camera.position.x).toBeCloseTo(home.position.x);
    expect(camera.position.y).toBeCloseTo(home.position.y);
    expect(camera.position.z).toBeCloseTo(home.position.z);
    await r.unmount();
  });
});

describe('TKT-002 AC-8: OrbitControls zoom limits from bounds', () => {
  it('controls use orbitLimits(viewBounds) and target the home target', async () => {
    const r = await mount();
    const controls = state.controls as unknown as {
      minDistance: number; maxDistance: number; target: { x: number; y: number; z: number };
    };
    const bp = useBloom.getState().blueprint!;
    const home = computeCameraHome(bp, 16 / 9);
    expect(controls.minDistance).toBeCloseTo(orbitLimits(viewBounds(bp)).minDistance);
    expect(controls.maxDistance).toBeCloseTo(orbitLimits(viewBounds(bp)).maxDistance);
    expect(controls.target.y).toBeCloseTo(home.target.y);
    await r.unmount();
  });
});

describe('TKT-004 AC-5: OrbitControls are disabled while dragging', () => {
  it('controls.enabled follows orbitEnabled', async () => {
    useBloom.setState({ placed: new Set(), mode: 'BUILD', drag: null });
    const r = await mount();
    const controls = () => state.controls as unknown as { enabled: boolean };
    expect(controls().enabled).toBe(true);
    await act(async () => useBloom.getState().beginDrag('plate-4x4', 'terracotta'));
    expect(controls().enabled).toBe(false);
    await act(async () => useBloom.getState().cancelDrag());
    expect(controls().enabled).toBe(true);
    await r.unmount();
  });
});
