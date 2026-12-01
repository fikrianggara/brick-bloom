import { Raycaster, Vector2, Vector3, type Camera } from 'three';
import { explodedPos } from '../domain/explode';
import type { ColorId, PartId, Vec3 } from '../domain/types';
import { STUD } from '../domain/units';
import { brickById } from '../state/selectors';
import { useBloom } from '../state/store';
import { ghostPlanePoint, pickSlot, snapRadiusPx, type ScreenPoint, type SlotCandidate } from './snap';

/**
 * Drag from the tray (AFD §3, §6.3): window pointer events → project the candidates
 * (Vector3.project) → pickSlot → store.updateSnap; pointerup → store.endDrag.
 * The Ghost component reads `ghostFrame()` every frame.
 */

/** Batal drop: ghost → tray point, fade out (TRD §4.5). */
export const CANCEL_MS = 200;

export interface View { camera: Camera; rect: { left: number; top: number; width: number; height: number } }
export interface GhostSpec { partId: PartId; color: ColorId }
export interface GhostFrame extends GhostSpec {
  /** World position; null = not shown (cursor outside the canvas). */
  pos: Vec3 | null;
  snapped: boolean;
  /** Slot whose rotation the ghost takes (snapped, else nearest candidate). */
  refId: string | null;
  /** 0..1, multiplied into the ghost material opacity. */
  opacity: number;
}

let viewProvider: (() => View | null) | null = null;
/** The canvas registers its camera + rect here (render/Ghost). */
export function setViewProvider(fn: (() => View | null) | null) {
  viewProvider = fn;
}

const S = () => useBloom.getState();

/** World → client px (+ distance to the camera as depth). */
function project(p: Vec3, { camera, rect }: View): ScreenPoint & { depth: number } {
  const v = new Vector3(p.x, p.y, p.z);
  const depth = v.distanceTo(camera.getWorldPosition(new Vector3()));
  v.project(camera);
  return { x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height, depth };
}

function slotWorld(id: string): Vec3 | null {
  const { blueprint, explode } = S();
  const b = blueprint && brickById(blueprint, id);
  return b ? explodedPos(b, explode, blueprint.bricks) : null;
}

/** Client coordinates of a slot (test hook, TRD §5). */
export function slotScreen(id: string): ScreenPoint | null {
  const view = viewProvider?.();
  const p = slotWorld(id);
  if (!view || !p) return null;
  const { x, y } = project(p, view);
  return { x, y };
}

type Phase =
  | { kind: 'idle' }
  | { kind: 'drag'; spec: GhostSpec; origin: ScreenPoint; cursor: ScreenPoint; pos: Vec3 | null; snapped: boolean; refId: string | null; detach: () => void }
  | { kind: 'cancel'; spec: GhostSpec; refId: string | null; from: Vec3; to: Vec3; t0: number | null };

let phase: Phase = { kind: 'idle' };
const listeners = new Set<() => void>();
let specSnapshot: GhostSpec | null = null;

function setPhase(p: Phase) {
  phase = p;
  const spec = p.kind === 'idle' ? null : p.spec;
  if (spec !== specSnapshot) {
    specSnapshot = spec;
    listeners.forEach((fn) => fn());
  }
}

/** Part + color of the ghost while dragging or cancelling, else null (useSyncExternalStore). */
export const ghostSpec = () => specSnapshot;
export function subscribeGhost(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

const inside = (c: ScreenPoint, r: View['rect']) =>
  c.x >= r.left && c.x <= r.left + r.width && c.y >= r.top && c.y <= r.top + r.height;

/** Re-project the candidates for the current cursor and camera, update the snap and the ghost position. */
function update() {
  if (phase.kind !== 'drag') return;
  const view = viewProvider?.();
  const drag = S().drag;
  if (!view || !drag) return;
  const { cursor } = phase;
  const placed = S().placed;
  const cands = drag.candidateIds
    .filter((id) => !placed.has(id))
    .map((id) => {
      const world = slotWorld(id)!;
      return { id, world, ...project(world, view) };
    });
  const screenCands: SlotCandidate[] = cands.map(({ id, x, y, depth }) => ({ id, screen: { x, y }, depth }));
  const withScreen = cands.map((c) => ({ screen: { x: c.x, y: c.y }, world: c.world }));

  // One stud on screen, measured at the candidate nearest to the cursor, along the camera's right axis.
  const nearest = [...cands].sort((a, b) => Math.hypot(a.x - cursor.x, a.y - cursor.y) - Math.hypot(b.x - cursor.x, b.y - cursor.y))[0];
  let radius = snapRadiusPx(0);
  if (nearest) {
    const right = new Vector3().setFromMatrixColumn(view.camera.matrixWorld, 0).normalize().multiplyScalar(STUD);
    const q = project({ x: nearest.world.x + right.x, y: nearest.world.y + right.y, z: nearest.world.z + right.z }, view);
    radius = snapRadiusPx(Math.hypot(q.x - nearest.x, q.y - nearest.y));
  }

  const id = pickSlot(cursor, screenCands, radius);
  S().updateSnap(id);
  phase.snapped = id !== null;
  phase.refId = id ?? nearest?.id ?? null;
  if (id) {
    phase.pos = cands.find((c) => c.id === id)!.world;
  } else if (inside(cursor, view.rect)) {
    const ndc = new Vector2((cursor.x - view.rect.left) / view.rect.width * 2 - 1, -((cursor.y - view.rect.top) / view.rect.height) * 2 + 1);
    const rc = new Raycaster();
    rc.setFromCamera(ndc, view.camera);
    const { origin: o, direction: d } = rc.ray;
    phase.pos = ghostPlanePoint(cursor, { origin: { x: o.x, y: o.y, z: o.z }, dir: { x: d.x, y: d.y, z: d.z } }, withScreen);
  } else {
    phase.pos = null;
  }
}

/** Ghost back toward the tray point, at the ghost's depth. */
function startCancel() {
  if (phase.kind !== 'drag') return;
  const { spec, pos, origin, refId } = phase;
  phase.detach();
  const view = viewProvider?.();
  if (!pos || !view) {
    setPhase({ kind: 'idle' });
    return;
  }
  const z = new Vector3(pos.x, pos.y, pos.z).project(view.camera).z;
  const t = new Vector3((origin.x - view.rect.left) / view.rect.width * 2 - 1, -((origin.y - view.rect.top) / view.rect.height) * 2 + 1, z)
    .unproject(view.camera);
  setPhase({ kind: 'cancel', spec, refId, from: pos, to: { x: t.x, y: t.y, z: t.z }, t0: null });
}

/** pointerdown on a tray item. Returns false (no drag) when the part has no candidates (AC-3). */
export function startDrag(partId: PartId, color: ColorId, clientX: number, clientY: number): boolean {
  resetDrag();
  S().beginDrag(partId, color);
  if (!S().drag) return false;

  const move = (e: MouseEvent) => {
    if (phase.kind !== 'drag') return;
    phase.cursor = { x: e.clientX, y: e.clientY };
    update();
  };
  const up = (e: MouseEvent) => {
    move(e);
    if (phase.kind !== 'drag') return;
    const { pos, snapped } = phase;
    phase.detach();
    S().endDrag(pos ?? { x: 0, y: 0, z: 0 });
    if (snapped) setPhase({ kind: 'idle' });
    else startCancel();
  };
  const cancel = () => startCancel();
  // Esc, a mode switch or a new flower clears the drag in the store: animate back.
  const unsub = useBloom.subscribe((s) => { if (!s.drag) startCancel(); });
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  const detach = () => {
    unsub();
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
  };
  const origin = { x: clientX, y: clientY };
  setPhase({ kind: 'drag', spec: { partId, color }, origin, cursor: origin, pos: null, snapped: false, refId: null, detach });
  update();
  return true;
}

/** Called by the Ghost every frame (`now` in ms). Null when there is nothing to draw. */
export function ghostFrame(now: number): GhostFrame | null {
  if (phase.kind === 'drag') {
    update(); // the camera may have moved
    return { ...phase.spec, pos: phase.pos, snapped: phase.snapped, refId: phase.refId, opacity: 1 };
  }
  if (phase.kind === 'cancel') {
    if (phase.t0 === null) phase.t0 = now;
    const t = Math.min(1, (now - phase.t0) / CANCEL_MS);
    if (t >= 1) {
      setPhase({ kind: 'idle' });
      return null;
    }
    const k = 1 - (1 - t) * (1 - t); // power2.out
    const { from, to } = phase;
    const pos = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k };
    return { ...phase.spec, pos, snapped: false, refId: phase.refId, opacity: 1 - t };
  }
  return null;
}

/** Busy = dragging or the cancel animation is running (test hook idle()). */
export const dragBusy = () => phase.kind !== 'idle';

/** Drop any drag/cancel state (tests, unmount). */
export function resetDrag() {
  if (phase.kind === 'drag') phase.detach();
  if (phase.kind !== 'idle') setPhase({ kind: 'idle' });
  S().cancelDrag();
}
