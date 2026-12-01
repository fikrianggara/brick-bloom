import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { explodedBounds } from '../domain/explode';
import { buildFlower } from '../domain/generator/buildFlower';
import { aster } from '../domain/presets/aster';
import type { Blueprint } from '../domain/types';
import { CAMERA_FOV, applyView, computeCameraHome, orbitLimits, viewBounds } from './camera';

const bp = buildFlower(aster);

function corners({ min, max }: Blueprint['bounds']): Vector3[] {
  const out: Vector3[] = [];
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) out.push(new Vector3(x, y, z));
  return out;
}

const radius = ({ min, max }: Blueprint['bounds']) => Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2;

describe('TKT-002 AC-5: cameraHome frames the flower (assembled and fully exploded)', () => {
  it('viewBounds is the union of assembled bounds and f=1 exploded bounds', () => {
    const vb = viewBounds(bp);
    const eb = explodedBounds(bp.bricks);
    for (const k of ['x', 'y', 'z'] as const) {
      expect(vb.min[k]).toBe(Math.min(bp.bounds.min[k], eb.min[k]));
      expect(vb.max[k]).toBe(Math.max(bp.bounds.max[k], eb.max[k]));
    }
  });

  it.each([16 / 9, 4 / 3, 9 / 16])('all 8 corners of assembled and exploded bounds project inside NDC [-1,1] (aspect %f)', (aspect) => {
    const cam = new PerspectiveCamera(CAMERA_FOV, aspect, 0.1, 500);
    applyView(cam, computeCameraHome(bp, aspect));
    for (const c of [...corners(bp.bounds), ...corners(explodedBounds(bp.bricks))]) {
      const p = c.project(cam);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(1);
      expect(p.z).toBeLessThan(1);
    }
  });

  it('looks at the view-bounds center along the blueprint direction, 25–35° above horizontal', () => {
    const home = computeCameraHome(bp, 16 / 9);
    const vb = viewBounds(bp);
    expect(home.target.y).toBeCloseTo((vb.min.y + vb.max.y) / 2);
    const t = new Vector3(home.target.x, home.target.y, home.target.z);
    const d = new Vector3(home.position.x, home.position.y, home.position.z).sub(t).normalize();
    const ref = new Vector3(bp.cameraHome.position.x, bp.cameraHome.position.y, bp.cameraHome.position.z)
      .sub(new Vector3(bp.cameraHome.target.x, bp.cameraHome.target.y, bp.cameraHome.target.z)).normalize();
    expect(d.distanceTo(ref)).toBeLessThan(1e-9);
    const elevation = (Math.asin(d.y) * 180) / Math.PI;
    expect(elevation).toBeGreaterThanOrEqual(25);
    expect(elevation).toBeLessThanOrEqual(35);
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
    const vb = viewBounds(bp);
    const { minDistance, maxDistance } = orbitLimits(vb);
    expect(minDistance).toBeCloseTo(radius(vb));
    expect(maxDistance).toBeCloseTo(4 * radius(vb));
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
