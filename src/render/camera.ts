import { PerspectiveCamera, Vector3, type Camera } from 'three';
import type { Blueprint, Vec3 } from '../domain/types';

export const CAMERA_FOV = 45;
/** Corners must land within this NDC radius (leaves a little breathing room). */
const MARGIN = 0.9;

export type View = Blueprint['cameraHome'];

const v3 = (v: Vec3) => new Vector3(v.x, v.y, v.z);
const radius = ({ min, max }: Blueprint['bounds']) => v3(max).sub(v3(min)).length() / 2;

function fits(cam: PerspectiveCamera, bounds: Blueprint['bounds']): boolean {
  const { min, max } = bounds;
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
    const p = new Vector3(x, y, z).project(cam);
    if (Math.abs(p.x) > MARGIN || Math.abs(p.y) > MARGIN || p.z >= 1) return false;
  }
  return true;
}

/**
 * Camera home for the current viewport: the blueprint's `cameraHome` target and
 * viewing direction, pulled back until all 8 bounds corners fit (AC-5).
 */
export function computeCameraHome(bp: Blueprint, aspect: number, fov = CAMERA_FOV): View {
  const target = v3(bp.cameraHome.target);
  const dir = v3(bp.cameraHome.position).sub(target).normalize();
  const cam = new PerspectiveCamera(fov, aspect, 0.1, 1e4);
  let dist = v3(bp.cameraHome.position).distanceTo(target);
  for (let i = 0; i < 100; i++) {
    applyView(cam, { position: target.clone().addScaledVector(dir, dist), target });
    if (fits(cam, bp.bounds)) break;
    dist *= 1.05;
  }
  const p = target.clone().addScaledVector(dir, dist);
  return { position: { x: p.x, y: p.y, z: p.z }, target: { ...bp.cameraHome.target } };
}

/** Move a camera to a view and refresh its matrices. */
export function applyView(cam: Camera, view: { position: Vec3; target: Vec3 }): void {
  cam.position.set(view.position.x, view.position.y, view.position.z);
  cam.lookAt(view.target.x, view.target.y, view.target.z);
  cam.updateMatrixWorld();
}

/** Zoom limits for OrbitControls, derived from the bounds radius (AC-8). */
export function orbitLimits(bounds: Blueprint['bounds']): { minDistance: number; maxDistance: number } {
  const r = radius(bounds);
  return { minDistance: r, maxDistance: 4 * r };
}
