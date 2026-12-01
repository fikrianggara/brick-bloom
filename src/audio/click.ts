import { prefersReducedMotion, T } from '../animation/director';
import { useBloom, type BloomState } from '../state/store';

/** The slice of AudioContext the click uses (injectable for tests). */
export type ClickContext = Pick<AudioContext, 'currentTime' | 'destination' | 'createOscillator' | 'createGain'>
  & { state?: AudioContextState; resume?: () => Promise<void> };

/** Short pitched blip: place is brighter than remove (FR-43). Frequencies in Hz. */
export const CLICK = {
  place: { from: 1800, to: 900 },
  remove: { from: 700, to: 320 },
} as const;
const VOLUME = 0.06;
const LENGTH = 0.06;
/** A bulk change (complete step, remove all) clicks per brick up to this many. */
export const MAX_CLICKS_PER_CHANGE = 8;

/** Synthesize one click at `at` (AudioContext time). */
export function playClick(ctx: ClickContext, kind: keyof typeof CLICK, at: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(CLICK[kind].from, at);
  osc.frequency.exponentialRampToValueAtTime(CLICK[kind].to, at + LENGTH * 0.6);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(VOLUME, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + LENGTH);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(at);
  osc.stop(at + LENGTH + 0.01);
}

const defaultIdle = (fn: () => void) => {
  if (typeof globalThis.requestIdleCallback === 'function') globalThis.requestIdleCallback(() => fn(), { timeout: 3000 });
  else setTimeout(fn, 1000);
};

const defaultContext = (): ClickContext | null => {
  const Ctor = globalThis.AudioContext;
  return Ctor ? new Ctor() : null;
};

/**
 * Click on every place / remove (FR-43), synthesized with WebAudio — no audio files. A placed
 * brick clicks when it seats (end of its flight), a removed one when it lifts off. Silent when
 * `settings.muted`, when a flower loads and when saved progress is restored. Returns a disposer.
 */
export function startClickSound({
  createContext = defaultContext,
  whenIdle = defaultIdle,
}: { createContext?: () => ClickContext | null; whenIdle?: (fn: () => void) => void } = {}): () => void {
  let ctx: ClickContext | null | undefined;
  let stopped = false;
  const context = () => {
    if (ctx === undefined) {
      try { ctx = createContext(); } catch { ctx = null; }
    }
    if (ctx?.state === 'suspended') void ctx.resume?.().catch(() => {});
    return ctx;
  };
  // Creating an AudioContext costs ~150–200 ms on the main thread: do it while idle, not on the
  // first click (it starts suspended until a user gesture; resume() is cheap) — TKT-006 polish c.
  whenIdle(() => { if (!stopped) context(); });

  const unsubscribe = useBloom.subscribe((s: BloomState, prev: BloomState) => {
    if (s.placed === prev.placed || s.settings.muted) return;
    if (!s.blueprint || s.blueprint !== prev.blueprint || (prev.resumeOffer && !s.resumeOffer)) return;
    const added = [...s.placed].filter((id) => !prev.placed.has(id)).length;
    const removed = [...prev.placed].filter((id) => !s.placed.has(id)).length;
    const c = context();
    if (!c) return;
    const reduced = prefersReducedMotion();
    const dropped = s.lastDrop !== prev.lastDrop;
    const seat = reduced ? T.reduced : dropped ? T.seat : T.fly + T.seat;
    const now = c.currentTime;
    for (let i = 0; i < Math.min(removed, MAX_CLICKS_PER_CHANGE); i++) playClick(c, 'remove', now + i * T.stagger);
    for (let i = 0; i < Math.min(added, MAX_CLICKS_PER_CHANGE); i++) playClick(c, 'place', now + seat + i * T.stagger);
  });
  return () => {
    stopped = true;
    unsubscribe();
  };
}
