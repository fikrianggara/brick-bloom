import gsap from 'gsap';
import { explodedPos } from '../domain/explode';
import type { Blueprint, Vec3 } from '../domain/types';
import { add, normalize, scale } from '../domain/vec';
import { brickById, order } from '../state/selectors';
import { useBloom } from '../state/store';

/** TRD §4.5 timings (seconds). */
export const T = { fly: 0.3, seat: 0.15, removeIn: 0.15, removeOut: 0.2, stagger: 0.12, reduced: 0.12 } as const;
const APPROACH = 1.5;
const SPAWN_UP = 4;
const SPAWN_FRONT = 3;

export interface TweenVars { x?: number; y?: number; z?: number; opacity?: number; duration?: number; ease?: string }

/** The slice of a GSAP timeline the director uses (injectable for tests). */
export interface TimelineLike {
  to(target: object, vars: TweenVars, position?: number): unknown;
  progress(value: number): unknown;
  isActive(): boolean;
  time(): number;
  kill(): void;
}
export type TimelineFactory = (vars: { onComplete: () => void }) => TimelineLike;

/** Visual transform of an animating brick (Placing/Removing, AFD §6.2). */
export interface BrickAnim { x: number; y: number; z: number; opacity: number; kind: 'place' | 'remove' }

export interface Director {
  get(id: string): BrickAnim | undefined;
  /** Ids currently animating (removing ones are no longer in `placed` but must stay rendered). */
  ids(): string[];
  busy(): boolean;
  /** Fires when the animating set changes. */
  subscribe(fn: () => void): () => void;
  dispose(): void;
}

/** settings.reducedMotion true/false overrides; null follows the OS preference (FR-44, DBD §3.6). */
export function prefersReducedMotion(): boolean {
  const setting = useBloom.getState().settings.reducedMotion;
  if (setting !== null) return setting;
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

interface Batch { tl: TimelineLike; ids: string[]; done: boolean }

export function createDirector({
  timeline = (vars) => gsap.timeline(vars),
  reducedMotion = prefersReducedMotion,
}: { timeline?: TimelineFactory; reducedMotion?: () => boolean } = {}): Director {
  const anims = new Map<string, BrickAnim>();
  const listeners = new Set<() => void>();
  let active: Batch | null = null;
  let snapshot: string[] = [];

  const notify = () => {
    snapshot = [...anims.keys()];
    listeners.forEach((fn) => fn());
  };

  const complete = (batch: Batch) => {
    if (batch.done) return;
    batch.done = true;
    for (const id of batch.ids) anims.delete(id);
    if (active === batch) active = null;
    notify();
  };

  /** Interruption policy (TRD §4.5): fast-forward the active timeline. */
  const finishActive = () => {
    const b = active;
    if (!b) return;
    if (!b.done) b.tl.progress(1);
    complete(b);
  };

  const spawnOffset = (bp: Blueprint): Vec3 => {
    const { position, target } = bp.cameraHome;
    const front = normalize({ x: position.x - target.x, y: 0, z: position.z - target.z });
    return add({ x: 0, y: SPAWN_UP, z: 0 }, scale(front, SPAWN_FRONT));
  };

  /** `dropFrom`: the brick was dropped from the ghost at this point (short seat only, TRD §4.5). */
  const tweenBrick = (tl: TimelineLike, bp: Blueprint, id: string, kind: BrickAnim['kind'], at: number, reduced: boolean, dropFrom?: Vec3) => {
    const b = brickById(bp, id);
    if (!b) return;
    const slot = explodedPos(b, useBloom.getState().explode, bp.bricks);
    const approach = add(slot, scale(b.insertDir, -APPROACH));
    const off = spawnOffset(bp);
    let a: BrickAnim;
    if (reduced) {
      a = { ...slot, opacity: kind === 'place' ? 0 : 1, kind };
      tl.to(a, { opacity: kind === 'place' ? 1 : 0, duration: T.reduced, ease: 'none' }, at);
    } else if (kind === 'place' && dropFrom) {
      a = { ...dropFrom, opacity: 1, kind };
      tl.to(a, { ...slot, duration: T.seat, ease: 'back.out(2)' }, at);
    } else if (kind === 'place') {
      a = { ...add(approach, off), opacity: 0, kind };
      tl.to(a, { ...approach, opacity: 1, duration: T.fly, ease: 'power2.out' }, at);
      tl.to(a, { ...slot, duration: T.seat, ease: 'back.out(2)' }, at + T.fly);
    } else {
      a = { ...slot, opacity: 1, kind };
      const exit = add(approach, { x: off.x, y: -SPAWN_UP, z: off.z }); // down/front, toward the tray
      tl.to(a, { ...approach, duration: T.removeIn, ease: 'power2.in' }, at);
      tl.to(a, { ...exit, opacity: 0, duration: T.removeOut, ease: 'power2.in' }, at + T.removeIn);
    }
    anims.set(id, a);
  };

  let prev = useBloom.getState();
  const unsubscribe = useBloom.subscribe((s) => {
    const before = prev;
    prev = s;
    // FR-03: G finishes running animations before the gallery shows.
    if (s.galleryOpen && !before.galleryOpen) finishActive();
    if (s.placed === before.placed) return;
    const bp = s.blueprint;
    // New flower, or saved progress restored (FR-02): not a user edit, no animation.
    if (!bp || bp !== before.blueprint || (before.resumeOffer && !s.resumeOffer)) {
      finishActive();
      return;
    }
    const added = order(bp).filter((id) => s.placed.has(id) && !before.placed.has(id));
    const removed = order(bp).filter((id) => !s.placed.has(id) && before.placed.has(id)).reverse();
    const reduced = reducedMotion();
    // A drop sets lastDrop in the same update as placed.
    const drop = s.lastDrop !== before.lastDrop ? s.lastDrop : null;

    // Autoplay ticks every 120 ms: join the running timeline so each brick gets its full flight.
    if (s.autoplay && active && !active.done && active.tl.isActive() && removed.length === 0) {
      const batch = active;
      added.forEach((id, i) => {
        if (anims.has(id)) return;
        tweenBrick(batch.tl, bp, id, 'place', batch.tl.time() + i * T.stagger, reduced);
        batch.ids.push(id);
      });
      notify();
      return;
    }

    finishActive();
    const batch: Batch = { tl: undefined as unknown as TimelineLike, ids: [...removed, ...added], done: false };
    batch.tl = timeline({ onComplete: () => complete(batch) });
    active = batch;
    removed.forEach((id, i) => tweenBrick(batch.tl, bp, id, 'remove', i * T.stagger, reduced));
    added.forEach((id, i) => tweenBrick(batch.tl, bp, id, 'place', i * T.stagger, reduced, drop?.id === id ? drop.from : undefined));
    notify();
  });

  return {
    get: (id) => anims.get(id),
    ids: () => snapshot,
    busy: () => anims.size > 0,
    subscribe(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    dispose() {
      unsubscribe();
      if (active && !active.done) active.tl.kill();
      active = null;
      anims.clear();
      listeners.clear();
    },
  };
}

let current: Director | null = null;

/** App-wide director (started by App). Null in tests that do not start one. */
export const getDirector = () => current;

export function startDirector(opts?: Parameters<typeof createDirector>[0]): () => void {
  current?.dispose();
  const d = createDirector(opts);
  current = d;
  return () => {
    d.dispose();
    if (current === d) current = null;
  };
}
