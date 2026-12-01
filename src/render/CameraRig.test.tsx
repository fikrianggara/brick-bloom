// @vitest-environment jsdom
import { useThree, type RootState } from '@react-three/fiber';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { act } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useBloom } from '../state/store';
import { computeCameraHome, orbitLimits } from './camera';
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
    expect(controls.minDistance).toBeCloseTo(orbitLimits(bp).minDistance);
    expect(controls.maxDistance).toBeCloseTo(orbitLimits(bp).maxDistance);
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

describe('TKT-006 polish e: exploding reframes the camera smoothly', () => {
  it('moves out gradually toward the explode-1 framing and back in at explode 0', async () => {
    useBloom.setState({ explode: 0 });
    const r = await mount();
    const { camera, size } = state;
    const bp = useBloom.getState().blueprint!;
    const controls = state.controls as unknown as { target: { x: number; y: number; z: number } };
    const dist = () => camera.position.distanceTo(controls.target as never);
    const d0 = dist();
    const far = computeCameraHome(bp, aspectOf(size), 1);
    const dFar = Math.hypot(far.position.x - far.target.x, far.position.y - far.target.y, far.position.z - far.target.z);
    await act(async () => useBloom.getState().setExplode(1));
    await r.advanceFrames(1, 1 / 60);
    expect(dist()).toBeGreaterThan(d0);
    expect(dist()).toBeLessThan(dFar - 0.01);
    await r.advanceFrames(120, 1 / 60);
    expect(dist()).toBeCloseTo(dFar, 1);
    await act(async () => useBloom.getState().setExplode(0));
    await r.advanceFrames(120, 1 / 60);
    expect(dist()).toBeCloseTo(d0, 1);
    await r.unmount();
  });
});
