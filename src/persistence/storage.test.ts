// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildFlower } from '../domain/generator/buildFlower';
import { topoOrder } from '../domain/graph';
import { aster } from '../domain/presets/aster';
import {
  clearProgress, loadProgress, loadSettings, progressKey, saveProgress, saveSettings, SETTINGS_KEY,
} from './storage';

const bp = buildFlower(aster);
const KEY = progressKey('aster');
const firstN = (n: number) => topoOrder(bp).slice(0, n);

// DBD §6: jsdom localStorage only, cleared after every test.
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

const put = (v: unknown) => localStorage.setItem(KEY, typeof v === 'string' ? v : JSON.stringify(v));
const stored = (over: Record<string, unknown> = {}) => ({
  flowerId: 'aster', fingerprint: bp.fingerprint, placedIds: firstN(5), explode: 0.25,
  updatedAt: '2026-12-01T07:12:00.000Z', ...over,
});

describe('TKT-005 AC-4: progress record (DBD §3.5)', () => {
  it('saveProgress writes brickbloom:v1:progress:<flowerId> with the DBD schema', () => {
    expect(saveProgress(bp, new Set(firstN(3)), 0.5, new Date('2026-12-01T07:12:00Z'))).toBe(true);
    expect(KEY).toBe('brickbloom:v1:progress:aster');
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({
      flowerId: 'aster', fingerprint: bp.fingerprint, placedIds: firstN(3), explode: 0.5,
      updatedAt: '2026-12-01T07:12:00.000Z',
    });
  });

  it('placedIds are written in topoOrder regardless of set order', () => {
    saveProgress(bp, new Set(firstN(4).reverse()), 0);
    expect(JSON.parse(localStorage.getItem(KEY)!).placedIds).toEqual(firstN(4));
  });

  it('clearProgress removes the key', () => {
    saveProgress(bp, new Set(firstN(3)), 0);
    clearProgress('aster');
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

describe('TKT-005 AC-5: loadProgress', () => {
  it('nothing stored ⇒ null', () => {
    expect(loadProgress(bp)).toBeNull();
  });

  it('same fingerprint ⇒ restored as is, no notice', () => {
    put(stored());
    expect(loadProgress(bp)).toEqual({ placedIds: firstN(5), explode: 0.25, notice: false });
  });

  it('different fingerprint ⇒ largest closed subset of still-existing ids + notice', () => {
    const ids = firstN(6);
    // ids[1] vanished in the new blueprint: everything depending on it must go too.
    const gone = ids[1]!;
    const dependsOnGone = (id: string) => {
      const seen = new Set([gone]);
      for (const x of topoOrder(bp)) {
        const b = bp.bricks.find((y) => y.id === x)!;
        if (b.dependsOn.some((d) => seen.has(d))) seen.add(x);
      }
      return seen.has(id);
    };
    put(stored({ fingerprint: 'old00000', placedIds: [...ids.filter((id) => id !== gone), 'removed-brick-99'] }));
    const r = loadProgress(bp)!;
    expect(r.notice).toBe(true);
    expect(r.placedIds).toEqual(ids.filter((id) => !dependsOnGone(id)));
    expect(r.placedIds).not.toContain('removed-brick-99');
  });

  it.each([
    ['invalid JSON', '{not json'],
    ['not an object', '42'],
    ['flowerId mismatch', stored({ flowerId: 'tulip' })],
    ['placedIds not an array', stored({ placedIds: 'base-01' })],
    ['placedIds with non-string', stored({ placedIds: [1, 2] })],
    ['explode out of range', stored({ explode: 3 })],
    ['explode not a number', stored({ explode: 'x' })],
    ['fingerprint missing', stored({ fingerprint: undefined })],
    ['bad updatedAt', stored({ updatedAt: 'yesterday' })],
    ['same fingerprint but unknown id', stored({ placedIds: [...firstN(2), 'nope'] })],
    ['same fingerprint but not closed', stored({ placedIds: firstN(5).slice(1) })],
  ])('corrupt (%s) ⇒ key deleted, null', (_, v) => {
    put(v);
    expect(loadProgress(bp)).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('getItem throwing (storage blocked) ⇒ null, no crash', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    expect(loadProgress(bp)).toBeNull();
    expect(loadSettings()).toEqual({ muted: false, reducedMotion: null });
  });
});

describe('TKT-005 AC-6: setItem throwing', () => {
  it('saveProgress / saveSettings return false instead of throwing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
    expect(saveProgress(bp, new Set(firstN(1)), 0)).toBe(false);
    expect(saveSettings({ muted: true, reducedMotion: null })).toBe(false);
  });
});

describe('TKT-005 AC-7: settings (DBD §3.6)', () => {
  it('defaults when nothing stored', () => {
    expect(loadSettings()).toEqual({ muted: false, reducedMotion: null });
  });

  it('round-trips under brickbloom:v1:settings', () => {
    expect(SETTINGS_KEY).toBe('brickbloom:v1:settings');
    saveSettings({ muted: true, reducedMotion: false });
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual({ muted: true, reducedMotion: false });
    expect(loadSettings()).toEqual({ muted: true, reducedMotion: false });
    saveSettings({ muted: false, reducedMotion: null });
    expect(loadSettings()).toEqual({ muted: false, reducedMotion: null });
  });

  it.each(['{', '[]', '{"muted":"yes","reducedMotion":null}', '{"muted":false,"reducedMotion":1}'])(
    'corrupt settings %s ⇒ key deleted, defaults',
    (raw) => {
      localStorage.setItem(SETTINGS_KEY, raw);
      expect(loadSettings()).toEqual({ muted: false, reducedMotion: null });
      expect(localStorage.getItem(SETTINGS_KEY)).toBeNull();
    },
  );
});
