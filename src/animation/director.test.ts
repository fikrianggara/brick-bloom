import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { explodedPos } from '../domain/explode';
import type { Vec3 } from '../domain/types';
import { useBloom } from '../state/store';
import { createDirector, type Director, type TimelineFactory, type TweenVars } from './director';

interface Tween { target: Record<string, number>; vars: TweenVars; at: number }
interface FakeTl {
  tweens: Tween[];
  progressCalls: number[];
  onComplete: () => void;
}

const log: string[] = [];
let tls: FakeTl[] = [];
const factory: TimelineFactory = ({ onComplete }) => {
  const tl: FakeTl = { tweens: [], progressCalls: [], onComplete };
  const n = tls.length;
  tls.push(tl);
  log.push(`create#${n}`);
  let done = false;
  const api = {
    to(target: object, vars: TweenVars, at = 0) { tl.tweens.push({ target: target as Record<string, number>, vars, at }); return api; },
    progress(v: number) { log.push(`progress#${n}(${v})`); tl.progressCalls.push(v); done = true; return api; },
    isActive: () => !done,
    time: () => 0,
    kill() {},
  };
  return api;
};

const S = () => useBloom.getState();
const bp = () => S().blueprint!;
const brick = (id: string) => bp().bricks.find((b) => b.id === id)!;
const sub = (a: Vec3, b: Vec3) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const scaleV = (a: Vec3, k: number) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const expectAt = (vars: TweenVars, p: Vec3) => {
  expect(vars.x).toBeCloseTo(p.x);
  expect(vars.y).toBeCloseTo(p.y);
  expect(vars.z).toBeCloseTo(p.z);
};
const tweensOf = (tl: FakeTl, id: string, d: Director) => tl.tweens.filter((t) => t.target === (d.get(id) as unknown));
const total = (ts: Tween[]) => ts.reduce((s, t) => s + (t.vars.duration ?? 0), 0);

let reduced = false;
let d: Director;

beforeEach(() => {
  log.length = 0;
  tls = [];
  reduced = false;
  S().selectFlower('aster');
  useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [], explode: 0 });
  d = createDirector({ timeline: factory, reducedMotion: () => reduced });
});
afterEach(() => d.dispose());

describe('TKT-003 AC-6: animation director', () => {
  it('place: 300 ms fly power2.out to slot − insertDir×1.5, then 150 ms seat back.out(2) to the slot', () => {
    S().placeNext();
    expect(tls).toHaveLength(1);
    const b = brick('base-01');
    const slot = explodedPos(b, 0, bp().bricks);
    const [fly, seat] = tweensOf(tls[0]!, 'base-01', d);
    expect(fly!.vars).toMatchObject({ duration: 0.3, ease: 'power2.out', opacity: 1 });
    expectAt(fly!.vars, sub(slot, scaleV(b.insertDir, 1.5)));
    expect(seat!.vars).toMatchObject({ duration: 0.15, ease: 'back.out(2)' });
    expect(seat!.at).toBeCloseTo(0.3);
    expectAt(seat!.vars, slot);
    // starts at a spawn point above the approach point, invisible
    const a = d.get('base-01')!;
    expect(a.y).toBeGreaterThan(fly!.vars.y!);
    expect(a.opacity).toBe(0);
  });

  it('remove: 350 ms power2.in via slot − insertDir×1.5, fading out; brick stays animated until done', () => {
    S().placeNext();
    S().undo();
    const tl = tls[1]!;
    const ts = tweensOf(tl, 'base-01', d);
    expect(total(ts)).toBeCloseTo(0.35);
    expect(ts.every((t) => t.vars.ease === 'power2.in')).toBe(true);
    const b = brick('base-01');
    expectAt(ts[0]!.vars, sub(explodedPos(b, 0, bp().bricks), scaleV(b.insertDir, 1.5)));
    expect(ts.at(-1)!.vars.opacity).toBe(0);
    expect(d.ids()).toEqual(['base-01']);
    tl.onComplete();
    expect(d.ids()).toEqual([]);
    expect(d.busy()).toBe(false);
  });

  it('calls progress(1) on the active timeline BEFORE creating the next one', () => {
    S().placeNext();
    S().placeNext();
    S().undo();
    expect(log).toEqual(['create#0', 'progress#0(1)', 'create#1', 'progress#1(1)', 'create#2']);
    // the fast-forwarded brick is no longer animating; only the newest diff is
    expect(d.ids()).toEqual(['stem-01']);
  });

  it('a finished timeline is not fast-forwarded again', () => {
    S().placeNext();
    tls[0]!.onComplete();
    S().placeNext();
    expect(tls[0]!.progressCalls).toEqual([]);
  });

  it('grouped diffs (completeStep / removeAll) stagger bricks 120 ms apart', () => {
    for (let i = 0; i < 12; i++) S().placeNext();
    S().completeStep();
    const tl = tls.at(-1)!;
    const starts = [...new Set(tl.tweens.filter((t) => t.vars.ease === 'power2.out').map((t) => t.at))];
    expect(starts).toHaveLength(12);
    starts.forEach((at, i) => expect(at).toBeCloseTo(i * 0.12));
  });

  it('reduced motion: fade in place, every tween ≤ 120 ms, ease none, no path', () => {
    reduced = true;
    S().placeNext();
    S().undo();
    for (const tl of tls) {
      for (const t of tl.tweens) {
        expect(t.vars.duration).toBeLessThanOrEqual(0.12);
        expect(t.vars.ease).toBe('none');
        expect(t.vars.x).toBeUndefined();
      }
    }
    expect(tls[0]!.tweens[0]!.vars.opacity).toBe(1);
    expect(tls[1]!.tweens[0]!.vars.opacity).toBe(0);
  });

  it('reduced motion defaults to prefers-reduced-motion and can be forced by settings', async () => {
    const { prefersReducedMotion } = await import('./director');
    expect(prefersReducedMotion()).toBe(false); // no matchMedia in node
    useBloom.setState({ settings: { muted: false, reducedMotion: true } });
    expect(prefersReducedMotion()).toBe(true);
    useBloom.setState({ settings: { muted: false, reducedMotion: null } });
  });

  it('selecting a flower does not animate and clears running animations', () => {
    S().placeNext();
    S().selectFlower('aster');
    expect(tls).toHaveLength(1);
    expect(tls[0]!.progressCalls).toEqual([1]);
    expect(d.ids()).toEqual([]);
  });

  it('notifies subscribers when the animating set changes', () => {
    let n = 0;
    const off = d.subscribe(() => { n++; });
    S().placeNext();
    expect(n).toBe(1);
    tls[0]!.onComplete();
    expect(n).toBe(2);
    off();
    S().placeNext();
    expect(n).toBe(2);
  });

  it('during autoplay, new bricks join the running timeline instead of cutting it short', () => {
    useBloom.setState({ autoplay: true });
    S().placeNext();
    S().placeNext();
    expect(tls).toHaveLength(1);
    expect(tls[0]!.progressCalls).toEqual([]);
    expect(d.ids()).toEqual(['base-01', 'stem-01']);
  });
});

describe('TKT-004 AC-4: a drop seats the brick from the ghost position (150 ms back.out(2))', () => {
  it('drop: one 150 ms back.out(2) tween from the ghost position to the slot, fully opaque', () => {
    S().beginDrag('plate-4x4', 'terracotta');
    S().updateSnap('base-01');
    const ghost = { x: 2, y: 1, z: 3 };
    S().endDrag(ghost);
    expect(tls).toHaveLength(1);
    const a = d.get('base-01')!;
    expect(a).toMatchObject({ ...ghost, opacity: 1, kind: 'place' });
    const ts = tweensOf(tls[0]!, 'base-01', d);
    expect(ts).toHaveLength(1);
    expect(ts[0]!.vars).toMatchObject({ duration: 0.15, ease: 'back.out(2)' });
    expectAt(ts[0]!.vars, explodedPos(brick('base-01'), 0, bp().bricks));
  });

  it('undo/redo after a drop use the normal animations again', () => {
    S().beginDrag('plate-4x4', 'terracotta');
    S().updateSnap('base-01');
    S().endDrag({ x: 2, y: 1, z: 3 });
    S().undo();
    S().redo();
    const ts = tweensOf(tls[2]!, 'base-01', d);
    expect(ts.map((t) => t.vars.duration)).toEqual([0.3, 0.15]);
  });

  it('reduced motion: a drop still just fades in place', () => {
    reduced = true;
    S().beginDrag('plate-4x4', 'terracotta');
    S().updateSnap('base-01');
    S().endDrag({ x: 2, y: 1, z: 3 });
    const ts = tweensOf(tls[0]!, 'base-01', d);
    expect(ts).toHaveLength(1);
    expect(ts[0]!.vars).toMatchObject({ duration: 0.12, ease: 'none', opacity: 1 });
  });
});

describe('TKT-005 AC-7: reducedMotion null follows prefers-reduced-motion; true/false override', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useBloom.setState({ settings: { muted: false, reducedMotion: null } });
  });

  it.each([
    [null, true, true],
    [null, false, false],
    [false, true, false],
    [true, false, true],
  ] as const)('settings.reducedMotion=%s, OS reduce=%s ⇒ %s', async (setting, os, expected) => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: os && q === '(prefers-reduced-motion: reduce)' }));
    useBloom.setState({ settings: { muted: false, reducedMotion: setting } });
    const { prefersReducedMotion } = await import('./director');
    expect(prefersReducedMotion()).toBe(expected);
  });
});

describe('TKT-005 AC-8: restoring saved progress is not animated', () => {
  it('resume() swaps placed without a timeline', () => {
    S().selectFlower('aster');
    S().offerResume({ placedIds: ['base-01', 'stem-01'], explode: 0 });
    S().resume();
    expect(S().placed.size).toBe(2);
    expect(tls).toHaveLength(0);
    expect(d.ids()).toEqual([]);
  });
});

describe('TKT-006 AC-2: opening the gallery finishes the running animation first (FR-03)', () => {
  it('openGallery() fast-forwards the active timeline and clears animating bricks', () => {
    S().placeNext();
    expect(d.busy()).toBe(true);
    S().openGallery();
    expect(log).toContain('progress#0(1)');
    expect(d.busy()).toBe(false);
    expect(d.ids()).toEqual([]);
  });
});
