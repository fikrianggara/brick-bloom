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

  // TKT-006 polish e (intentional change): home frames the bounds at the current explode factor —
  // tight on the assembled flower at 0, the exploded one at 1 — instead of always reserving room for f = 1.
  it.each([16 / 9, 4 / 3, 9 / 16])('explode 0 frames the assembled bounds and explode 1 the exploded bounds inside NDC (aspect %f)', (aspect) => {
    for (const [f, bounds] of [[0, bp.bounds], [1, explodedBounds(bp.bricks)]] as const) {
      const cam = new PerspectiveCamera(CAMERA_FOV, aspect, 0.1, 500);
      applyView(cam, computeCameraHome(bp, aspect, f));
      for (const c of corners(bounds)) {
        const p = c.project(cam);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(p.y)).toBeLessThanOrEqual(1);
        expect(p.z).toBeLessThan(1);
      }
    }
  });

  it('TKT-006 polish e: explode 0 is tight (assembled bounds reach ≥ 85% of the frame) and closer than explode 1', () => {
    const cam = new PerspectiveCamera(CAMERA_FOV, 16 / 9, 0.1, 500);
    const home0 = computeCameraHome(bp, 16 / 9, 0);
    applyView(cam, home0);
    const reach = Math.max(...corners(bp.bounds).map((c) => { const p = c.project(cam); return Math.max(Math.abs(p.x), Math.abs(p.y)); }));
    expect(reach).toBeGreaterThanOrEqual(0.85);
    const dist = (v: { position: { x: number; y: number; z: number }; target: { x: number; y: number; z: number } }) =>
      Math.hypot(v.position.x - v.target.x, v.position.y - v.target.y, v.position.z - v.target.z);
    expect(dist(home0)).toBeLessThan(dist(computeCameraHome(bp, 16 / 9, 1)));
  });

  it('TKT-006 polish e: a given view direction is kept (reframing while exploding keeps the orbit angle)', () => {
    const dir = { x: -1, y: 0.5, z: 0.2 };
    const home = computeCameraHome(bp, 16 / 9, 0.5, CAMERA_FOV, dir);
    const d = new Vector3(home.position.x - home.target.x, home.position.y - home.target.y, home.position.z - home.target.z).normalize();
    expect(d.distanceTo(new Vector3(dir.x, dir.y, dir.z).normalize())).toBeLessThan(1e-9);
  });

  it('looks at the assembled-bounds center along the blueprint direction, 25–35° above horizontal', () => {
    const home = computeCameraHome(bp, 16 / 9);
    const vb = bp.bounds;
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
  // TKT-006 polish e: minDistance comes from the assembled bounds so the tight home is reachable.
  it('min/max distance scale with the bounds radius and bracket the home distance', () => {
    const vb = viewBounds(bp);
    const { minDistance, maxDistance } = orbitLimits(bp);
    expect(minDistance).toBeCloseTo(radius(bp.bounds));
    expect(maxDistance).toBeCloseTo(4 * radius(vb));
    const home = computeCameraHome(bp, 16 / 9);
    const d = Math.hypot(home.position.x - home.target.x, home.position.y - home.target.y, home.position.z - home.target.z);
    expect(d).toBeGreaterThan(minDistance);
    expect(d).toBeLessThan(maxDistance);
  });

  it('bigger flowers give bigger limits', () => {
    const big = buildFlower({ ...aster, stem: { ...aster.stem, height: 20 } });
    expect(orbitLimits(big).maxDistance).toBeGreaterThan(orbitLimits(bp).maxDistance);
    expect(orbitLimits(big).minDistance).toBeGreaterThan(orbitLimits(bp).minDistance);
  });
});
