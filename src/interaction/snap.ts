import type { Vec3 } from '../domain/types';

/** Screen-space snapping (TRD §4.4). Pure: no three, no DOM. */

export interface ScreenPoint { x: number; y: number }
export interface SlotCandidate { id: string; screen: ScreenPoint; depth: number }
export interface Ray { origin: Vec3; dir: Vec3 }

/** Distances closer than this are a tie, decided by depth. */
export const TIE_PX = 4;
export const SNAP_MIN_PX = 24;
export const SNAP_MAX_PX = 64;

const dist = (a: ScreenPoint, b: ScreenPoint) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Nearest candidate within `radiusPx` of the cursor; when another candidate is
 * less than TIE_PX farther, the smaller depth (closest to the camera) wins. None ⇒ null.
 */
export function pickSlot(cursor: ScreenPoint, candidates: readonly SlotCandidate[], radiusPx: number): string | null {
  const inside = candidates
    .map((c) => ({ c, d: dist(cursor, c.screen) }))
    .filter(({ d }) => d <= radiusPx)
    .sort((a, b) => a.d - b.d);
  const best = inside[0];
  if (!best) return null;
  return inside
    .filter(({ d }) => d - best.d < TIE_PX)
    .reduce((w, x) => (x.c.depth < w.c.depth ? x : w)).c.id;
}

/** radiusPx = clamp(0.6 × on-screen width of one stud, 24, 64). */
export const snapRadiusPx = (studPx: number) => Math.min(SNAP_MAX_PX, Math.max(SNAP_MIN_PX, 0.6 * studPx));

/** Intersection of a ray with the horizontal plane y = h; null if parallel or behind the origin. */
export function rayPlaneY(ray: Ray, h: number): Vec3 | null {
  if (Math.abs(ray.dir.y) < 1e-9) return null;
  const t = (h - ray.origin.y) / ray.dir.y;
  if (t < 0) return null;
  return { x: ray.origin.x + ray.dir.x * t, y: h, z: ray.origin.z + ray.dir.z * t };
}

/**
 * Unsnapped ghost position: the cursor ray hits the horizontal plane at the height of
 * the candidate nearest to the cursor on screen. Null without candidates or intersection.
 */
export function ghostPlanePoint(
  cursor: ScreenPoint,
  ray: Ray,
  candidates: ReadonlyArray<{ screen: ScreenPoint; world: Vec3 }>,
): Vec3 | null {
  let nearest: { world: Vec3 } | null = null;
  let best = Infinity;
  for (const c of candidates) {
    const d = dist(cursor, c.screen);
    if (d < best) { best = d; nearest = c; }
  }
  return nearest ? rayPlaneY(ray, nearest.world.y) : null;
}
