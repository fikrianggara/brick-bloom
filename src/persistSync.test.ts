// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { topoOrder } from './domain/graph';
import { progressKey, SETTINGS_KEY } from './persistence/storage';
import {
  resetPersistSession, SAVE_DEBOUNCE_MS, startPersistence, TOAST_ADJUSTED, TOAST_SAVE_FAILED,
} from './persistSync';
import { useBloom } from './state/store';

const S = () => useBloom.getState();
const KEY = progressKey('aster');
const saved = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');
let stop: () => void = () => {};

function seed(ids: string[], over: Record<string, unknown> = {}) {
  S().selectFlower('aster');
  localStorage.setItem(KEY, JSON.stringify({
    flowerId: 'aster', fingerprint: S().blueprint!.fingerprint, placedIds: ids, explode: 0.5,
    updatedAt: '2026-12-01T07:00:00.000Z', ...over,
  }));
  useBloom.setState({ flowerId: null, blueprint: null, placed: new Set() });
}
const first = (n: number) => {
  S().selectFlower('aster');
  return topoOrder(S().blueprint!).slice(0, n);
};

beforeEach(() => {
  vi.useFakeTimers();
  resetPersistSession();
  useBloom.setState({ flowerId: null, blueprint: null, placed: new Set(), toast: null, resumeOffer: null, settings: { muted: false, reducedMotion: null } });
});
// DBD §6: jsdom localStorage, cleared after every test.
afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('TKT-005 AC-4: progress written ≤ 500 ms after a change (debounce 300 ms)', () => {
  it('debounced write of placedIds, explode, fingerprint, updatedAt', () => {
    stop = startPersistence();
    S().selectFlower('aster');
    S().setMode('BUILD');
    S().removeAll();
    S().placeNext();
    S().placeNext();
    S().setExplode(0.4);
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS - 1);
    expect(saved()).toBeNull();
    vi.advanceTimersByTime(1);
    const rec = saved();
    expect(rec).toMatchObject({ flowerId: 'aster', fingerprint: S().blueprint!.fingerprint, explode: 0.4 });
    expect(rec.placedIds).toEqual(topoOrder(S().blueprint!).slice(0, 2));
    expect(new Date(rec.updatedAt).toISOString()).toBe(rec.updatedAt);
    expect(SAVE_DEBOUNCE_MS).toBeLessThanOrEqual(500);
  });

  it('a burst of changes yields one write with the latest state', () => {
    stop = startPersistence();
    S().selectFlower('aster');
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    for (let i = 0; i < 5; i++) { S().setExplode(i / 10); vi.advanceTimersByTime(100); }
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    expect(spy.mock.calls.filter(([k]) => k === KEY)).toHaveLength(1);
    expect(saved().explode).toBe(0.4);
  });

  it('selecting a flower alone writes nothing; stop() flushes a pending write', () => {
    stop = startPersistence();
    S().selectFlower('aster');
    vi.advanceTimersByTime(1000);
    expect(saved()).toBeNull();
    S().setExplode(1);
    stop();
    expect(saved().explode).toBe(1);
  });
});

describe('TKT-005 AC-5: load on flower selection', () => {
  it('same fingerprint ⇒ offered as is, no toast', () => {
    const ids = first(5);
    seed(ids);
    stop = startPersistence();
    S().selectFlower('aster');
    expect(S().resumeOffer).toEqual({ placedIds: ids, explode: 0.5 });
    expect(S().toast).toBeNull();
  });

  it('fingerprint mismatch ⇒ adjusted subset offered + "Bunga ini diperbarui" toast', () => {
    const ids = first(5);
    seed([...ids, 'gone-99'], { fingerprint: 'deadbeef' });
    stop = startPersistence();
    S().selectFlower('aster');
    expect(S().resumeOffer?.placedIds).toEqual(ids);
    expect(S().toast?.text).toBe(TOAST_ADJUSTED);
    expect(TOAST_ADJUSTED).toBe('Bunga ini diperbarui; sebagian progres disesuaikan');
  });

  it('corrupt JSON ⇒ key deleted, clean start (complete flower, no offer)', () => {
    S().selectFlower('aster');
    localStorage.setItem(KEY, '{oops');
    useBloom.setState({ blueprint: null, flowerId: null });
    stop = startPersistence();
    S().selectFlower('aster');
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(S().resumeOffer).toBeNull();
    expect(S().placed.size).toBe(36);
  });

  it.each([['empty', 0], ['complete', 36]])('%s progress ⇒ no offer', (_, n) => {
    seed(first(n));
    stop = startPersistence();
    S().selectFlower('aster');
    expect(S().resumeOffer).toBeNull();
    expect(S().placed.size).toBe(36);
  });

  it('flower already selected before start ⇒ offered at start', () => {
    const ids = first(3);
    seed(ids);
    S().selectFlower('aster');
    stop = startPersistence();
    expect(S().resumeOffer?.placedIds).toEqual(ids);
  });

  it('no writes while the offer is pending (saved progress is not overwritten)', () => {
    const ids = first(5);
    seed(ids);
    stop = startPersistence();
    S().selectFlower('aster');
    S().setExplode(1);
    vi.advanceTimersByTime(1000);
    expect(saved().placedIds).toEqual(ids);
    S().resume();
    S().placeNext();
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    expect(saved().placedIds).toHaveLength(6);
  });
});

describe('TKT-005 AC-6: setItem throws ⇒ one toast per session, app keeps running', () => {
  it('"Progres tidak bisa disimpan" shown once even after repeated failures', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    stop = startPersistence();
    S().selectFlower('aster');
    S().setExplode(0.5);
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    expect(S().toast?.text).toBe(TOAST_SAVE_FAILED);
    expect(TOAST_SAVE_FAILED).toBe('Progres tidak bisa disimpan');
    S().dismissToast();
    S().setExplode(0.7);
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    S().setSettings({ muted: true });
    expect(S().toast).toBeNull();
    expect(S().explode).toBe(0.7);
  });
});

describe('TKT-005 AC-7: settings persisted under brickbloom:v1:settings', () => {
  it('loaded into the store at start and saved on change', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ muted: true, reducedMotion: false }));
    stop = startPersistence();
    expect(S().settings).toEqual({ muted: true, reducedMotion: false });
    S().setSettings({ reducedMotion: null });
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual({ muted: true, reducedMotion: null });
  });

  it('nothing stored ⇒ defaults with reducedMotion null', () => {
    stop = startPersistence();
    expect(S().settings).toEqual({ muted: false, reducedMotion: null });
    expect(localStorage.getItem(SETTINGS_KEY)).toBeNull();
  });
});

describe('TKT-006 AC-2: opening the gallery writes pending progress first (fresh card status)', () => {
  it('G flushes the debounced write immediately', () => {
    stop = startPersistence();
    S().selectFlower('aster');
    S().setMode('BUILD');
    S().removeAll();
    expect(saved()).toBeNull(); // still debounced
    S().openGallery();
    expect(saved()?.placedIds).toEqual([]);
  });
});

describe('TKT-006 AC-4: mute is persisted in settings', () => {
  it('toggleMute() writes settings.muted', () => {
    stop = startPersistence();
    S().toggleMute();
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual({ muted: true, reducedMotion: null });
    S().toggleMute();
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).muted).toBe(false);
  });
});
