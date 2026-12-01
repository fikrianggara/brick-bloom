import type { Vec3 } from './types';

export const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
export const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const scale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const length = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const distance = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export function normalize(a: Vec3): Vec3 {
  const len = length(a);
  return len === 0 ? { x: 0, y: 0, z: 0 } : scale(a, 1 / len);
}

const RAD = Math.PI / 180;

/** Horizontal point at `angle` degrees about +Y; angle 0 = +z, 90 = +x (same as rotating +z by rot.y). */
export function polar(r: number, angleDeg: number): Vec3 {
  return { x: r * Math.sin(angleDeg * RAD), y: 0, z: r * Math.cos(angleDeg * RAD) };
}

/** Rotate `v` by Euler angles in degrees, order 'YXZ' (three.js convention: R = Ry · Rx · Rz). */
export function rotateYXZ(v: Vec3, rot: Vec3): Vec3 {
  const [cx, sx] = [Math.cos(rot.x * RAD), Math.sin(rot.x * RAD)];
  const [cy, sy] = [Math.cos(rot.y * RAD), Math.sin(rot.y * RAD)];
  const [cz, sz] = [Math.cos(rot.z * RAD), Math.sin(rot.z * RAD)];
  // Rz
  const x1 = v.x * cz - v.y * sz;
  const y1 = v.x * sz + v.y * cz;
  const z1 = v.z;
  // Rx
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;
  // Ry
  return { x: x1 * cy + z2 * sy, y: y2, z: -x1 * sy + z2 * cy };
}
