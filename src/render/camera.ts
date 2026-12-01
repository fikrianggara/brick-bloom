import { PerspectiveCamera, Vector3, type Camera } from 'three';
import { explodedBounds } from '../domain/explode';
import type { Blueprint, Vec3 } from '../domain/types';

export const CAMERA_FOV = 45;
/** Corners must land within this NDC radius (leaves a little breathing room). */
const MARGIN = 0.9;

export type View = Blueprint['cameraHome'];

const v3 = (v: Vec3) => new Vector3(v.x, v.y, v.z);
const radius = ({ min, max }: { min: Vec3; max: Vec3 }) => v3(max).sub(v3(min)).length() / 2;

function fits(cam: PerspectiveCamera, bounds: Blueprint['bounds']): boolean {
  const { min, max } = bounds;
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
    const p = new Vector3(x, y, z).project(cam);
    if (Math.abs(p.x) > MARGIN || Math.abs(p.y) > MARGIN || p.z >= 1) return false;
  }
  return true;
}

type Bounds = Blueprint['bounds'];

/** Union of the assembled bounds and the fully exploded (f = 1) bounds. */
export function viewBounds(bp: Blueprint): Bounds {
  const e = explodedBounds(bp.bricks);
  const { min, max } = bp.bounds;
  return {
    min: { x: Math.min(min.x, e.min.x), y: Math.min(min.y, e.min.y), z: Math.min(min.z, e.min.z) },
    max: { x: Math.max(max.x, e.max.x), y: Math.max(max.y, e.max.y), z: Math.max(max.z, e.max.z) },
  };
}

/**
 * Camera home for the current viewport (AC-5; TKT-006 polish e): looks at the
 * center of the bounds at explode factor `explode` along `dir` (default: the
 * blueprint's `cameraHome` direction), at the closest distance where all 8
 * corners fit. explode 0 frames the assembled flower tightly.
 */
export function computeCameraHome(bp: Blueprint, aspect: number, explode = 0, fov = CAMERA_FOV, dir?: Vec3): View {
  const vb = explodedBounds(bp.bricks, explode);
  const target = v3(vb.min).add(v3(vb.max)).multiplyScalar(0.5);
  const d = dir ? v3(dir).normalize() : v3(bp.cameraHome.position).sub(v3(bp.cameraHome.target)).normalize();
  const cam = new PerspectiveCamera(fov, aspect, 0.1, 1e4);
  let dist = radius(vb);
  for (let i = 0; i < 400; i++) {
    applyView(cam, { position: target.clone().addScaledVector(d, dist), target });
    if (fits(cam, vb)) break;
    dist *= 1.01;
  }
  const p = target.clone().addScaledVector(d, dist);
  return { position: { x: p.x, y: p.y, z: p.z }, target: { x: target.x, y: target.y, z: target.z } };
}

/** Move a camera to a view and refresh its matrices. */
export function applyView(cam: Camera, view: { position: Vec3; target: Vec3 }): void {
  cam.position.set(view.position.x, view.position.y, view.position.z);
  cam.lookAt(view.target.x, view.target.y, view.target.z);
  cam.updateMatrixWorld();
}

/** Zoom limits for OrbitControls (AC-8): closest = assembled radius, farthest = 4 × exploded view radius. */
export function orbitLimits(bp: Blueprint): { minDistance: number; maxDistance: number } {
  return { minDistance: radius(bp.bounds), maxDistance: 4 * radius(viewBounds(bp)) };
}
