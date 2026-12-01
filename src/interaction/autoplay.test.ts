// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { topoOrder } from '../domain/graph';
import { useBloom } from '../state/store';
import { AUTOPLAY_MS, startAutoplay } from './autoplay';
import { handleKeyDown, resetShortcuts } from './shortcuts';

const S = () => useBloom.getState();
const press = (key: string) => handleKeyDown(new KeyboardEvent('keydown', { key }));
let stop: () => void;

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers();
  resetShortcuts();
  S().selectFlower('aster');
  useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [] });
  stop = startAutoplay();
});
afterEach(() => {
  stop();
  setHidden(false);
  vi.useRealTimers();
});

describe('TKT-003 AC-5: autoplay', () => {
  it('places one brick per 120 ms in topoOrder until complete, then turns itself off', () => {
    expect(AUTOPLAY_MS).toBe(120);
    press('a');
    expect(S().placed.size).toBe(1);
    vi.advanceTimersByTime(AUTOPLAY_MS);
    expect(S().placed.size).toBe(2);
    vi.advanceTimersByTime(AUTOPLAY_MS * 40);
    expect(S().placed.size).toBe(36);
    expect(S().autoplay).toBe(false);
    expect(S().history.map((c) => c.ids[0])).toEqual(topoOrder(S().blueprint!));
  });

  it('A stops it', () => {
    press('a');
    vi.advanceTimersByTime(AUTOPLAY_MS * 2);
    press('a');
    const n = S().placed.size;
    vi.advanceTimersByTime(AUTOPLAY_MS * 5);
    expect(S().placed.size).toBe(n);
    expect(n).toBe(3);
  });

  it('Esc stops it', () => {
    press('a');
    press('Escape');
    vi.advanceTimersByTime(AUTOPLAY_MS * 5);
    expect(S().placed.size).toBe(1);
    expect(S().autoplay).toBe(false);
  });

  it('document visibilitychange → hidden pauses it (resume manually with A)', () => {
    press('a');
    vi.advanceTimersByTime(AUTOPLAY_MS);
    setHidden(true);
    expect(S().autoplay).toBe(false);
    vi.advanceTimersByTime(AUTOPLAY_MS * 5);
    expect(S().placed.size).toBe(2);
    setHidden(false);
    press('a');
    expect(S().placed.size).toBe(3);
  });

  it('switching mode stops it; starting on a complete flower turns off at once', () => {
    press('a');
    press('1');
    vi.advanceTimersByTime(AUTOPLAY_MS * 5);
    expect(S().placed.size).toBe(1);
    S().selectFlower('aster');
    S().setMode('BUILD');
    press('a');
    expect(S().autoplay).toBe(false);
  });

  it('dispose clears the interval and listener', () => {
    stop();
    press('a');
    vi.advanceTimersByTime(AUTOPLAY_MS * 5);
    expect(S().placed.size).toBe(0);
    stop = startAutoplay();
  });
});
