import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useBloom } from '../state/store';
import { CLICK, MAX_CLICKS_PER_CHANGE, startClickSound, type ClickContext } from './click';

interface Osc { type: string; freq: Array<[string, number, number]>; start: number; stop: number }
const S = () => useBloom.getState();

let oscs: Osc[] = [];
let created = 0;
const param = (log: Array<[string, number, number]>) => ({
  setValueAtTime: (v: number, t: number) => { log.push(['set', v, t]); },
  exponentialRampToValueAtTime: (v: number, t: number) => { log.push(['exp', v, t]); },
});
function fakeContext(): ClickContext {
  created++;
  return {
    currentTime: 10,
    destination: {} as AudioDestinationNode,
    createOscillator() {
      const o: Osc = { type: '', freq: [], start: -1, stop: -1 };
      oscs.push(o);
      return {
        set type(v: string) { o.type = v; },
        frequency: param(o.freq),
        connect: (n: unknown) => n,
        start: (t: number) => { o.start = t; },
        stop: (t: number) => { o.stop = t; },
      } as unknown as OscillatorNode;
    },
    createGain() {
      const log: Array<[string, number, number]> = [];
      return { gain: param(log), connect: (n: unknown) => n } as unknown as GainNode;
    },
  };
}

let stop: () => void = () => {};
let idle: Array<() => void> = [];
beforeEach(() => {
  idle = [];
  oscs = [];
  created = 0;
  S().selectFlower('aster');
  useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [], settings: { muted: false, reducedMotion: false } });
  stop = startClickSound({ createContext: fakeContext, whenIdle: (fn) => idle.push(fn) });
});
afterEach(() => stop());

describe('TKT-006 AC-4: WebAudio click on place / remove', () => {
  it('placing a brick synthesizes one short click (no audio files)', () => {
    S().placeNext();
    expect(oscs).toHaveLength(1);
    const o = oscs[0]!;
    expect(o.freq[0]![1]).toBe(CLICK.place.from);
    expect(o.stop - o.start).toBeLessThanOrEqual(0.1);
    expect(o.start).toBeGreaterThanOrEqual(10); // scheduled at or after "now" (seat time)
  });

  it('removing sounds lower than placing', () => {
    S().placeNext();
    S().undo();
    expect(oscs).toHaveLength(2);
    expect(oscs[1]!.freq[0]![1]).toBe(CLICK.remove.from);
    expect(CLICK.remove.from).toBeLessThan(CLICK.place.from);
  });

  it('a bulk change clicks once per brick, staggered, capped', () => {
    for (let i = 0; i < 12; i++) S().placeNext(); // through hub
    oscs = [];
    S().completeStep(); // 12 petals at once
    expect(oscs).toHaveLength(Math.min(12, MAX_CLICKS_PER_CHANGE));
    const starts = oscs.map((o) => o.start);
    expect(starts[1]! - starts[0]!).toBeCloseTo(0.12);
  });

  it('muted: silent; M (toggleMute) brings it back', () => {
    S().toggleMute();
    S().placeNext();
    expect(oscs).toHaveLength(0);
    S().toggleMute();
    S().placeNext();
    expect(oscs).toHaveLength(1);
  });

  it('loading a flower or restoring saved progress is silent', () => {
    S().selectFlower('tulip');
    S().offerResume({ placedIds: ['base-01'], explode: 0 });
    S().resume();
    expect(oscs).toHaveLength(0);
  });

  it('TKT-006 polish c: the AudioContext is created once, while idle — not on the first click', () => {
    expect(created).toBe(0);
    idle.forEach((fn) => fn());
    expect(created).toBe(1);
    S().placeNext();
    S().placeNext();
    expect(created).toBe(1);
    expect(oscs).toHaveLength(2);
  });
});
