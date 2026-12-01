import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildFlower } from '../domain/generator/buildFlower';
import { aster } from '../domain/presets/aster';
import type { Blueprint } from '../domain/types';
import { CAMERA_FOV, applyView, computeCameraHome, orbitLimits } from './camera';

const bp = buildFlower(aster);

function corners({ min, max }: Blueprint['bounds']): Vector3[] {
  const out: Vector3[] = [];
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) out.push(new Vector3(x, y, z));
  return out;
}

describe('TKT-002 AC-5: cameraHome frames the flower', () => {
  it.each([16 / 9, 4 / 3, 9 / 16])('all 8 bounds corners project inside NDC [-1,1] (aspect %f)', (aspect) => {
    const cam = new PerspectiveCamera(CAMERA_FOV, aspect, 0.1, 500);
    applyView(cam, computeCameraHome(bp, aspect));
    for (const c of corners(bp.bounds)) {
      const p = c.project(cam);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(1);
      expect(p.z).toBeLessThan(1);
    }
  });

  it('keeps the blueprint cameraHome target and viewing direction', () => {
    const home = computeCameraHome(bp, 16 / 9);
    expect(home.target).toEqual(bp.cameraHome.target);
    const dir = (v: { x: number; y: number; z: number }) =>
      new Vector3(v.x, v.y, v.z).sub(new Vector3(home.target.x, home.target.y, home.target.z)).normalize();
    expect(dir(home.position).distanceTo(dir(bp.cameraHome.position))).toBeLessThan(1e-9);
  });

  it('applyView returns a moved camera to cameraHome (R reset)', () => {
    const cam = new PerspectiveCamera(CAMERA_FOV, 16 / 9, 0.1, 500);
    cam.position.set(-50, 3, 7);
    const home = computeCameraHome(bp, 16 / 9);
    applyView(cam, home);
    expect(cam.position.toArray()).toEqual([home.position.x, home.position.y, home.position.z]);
  });
});

describe('TKT-002 AC-8: OrbitControls distance limits derived from bounds', () => {
  it('min/max distance scale with the bounds radius and bracket the home distance', () => {
    const { minDistance, maxDistance } = orbitLimits(bp.bounds);
    const { min, max } = bp.bounds;
    const r = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2;
    expect(minDistance).toBeCloseTo(r);
    expect(maxDistance).toBeCloseTo(4 * r);
    const home = computeCameraHome(bp, 16 / 9);
    const d = Math.hypot(home.position.x - home.target.x, home.position.y - home.target.y, home.position.z - home.target.z);
    expect(d).toBeGreaterThan(minDistance);
    expect(d).toBeLessThan(maxDistance);
  });

  it('bigger bounds give bigger limits', () => {
    const big = { min: { x: -10, y: 0, z: -10 }, max: { x: 10, y: 30, z: 10 } };
    expect(orbitLimits(big).maxDistance).toBeGreaterThan(orbitLimits(bp.bounds).maxDistance);
  });
});
