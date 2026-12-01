// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBloom } from '../state/store';
import { handleKeyDown, resetShortcuts, SHORTCUTS } from './shortcuts';

const key = (k: string, init: KeyboardEventInit = {}, target?: EventTarget) => {
  const e = new KeyboardEvent('keydown', { key: k, ...init });
  if (target) Object.defineProperty(e, 'target', { value: target });
  return e;
};

beforeEach(() => {
  resetShortcuts();
  useBloom.getState().selectFlower('aster');
  useBloom.setState({ helpOpen: false, hintId: null });
});

describe('TKT-002 AC-4: E toggles explode 0 <-> 1', () => {
  it('E then E', () => {
    expect(useBloom.getState().explode).toBe(0);
    expect(handleKeyDown(key('e'))).toBe(true);
    expect(useBloom.getState().explode).toBe(1);
    handleKeyDown(key('E', { shiftKey: true }));
    expect(useBloom.getState().explode).toBe(0);
  });

  it('ignores auto-repeat, Ctrl/Cmd combos and text inputs', () => {
    handleKeyDown(key('e', { repeat: true }));
    handleKeyDown(key('e', { ctrlKey: true }));
    handleKeyDown(key('e', { metaKey: true }));
    handleKeyDown(key('e', {}, document.createElement('textarea')));
    expect(useBloom.getState().explode).toBe(0);
  });
});

describe('TKT-002 AC-5: R requests a camera reset', () => {
  it('R bumps cameraResetNonce', () => {
    const before = useBloom.getState().cameraResetNonce;
    expect(handleKeyDown(key('r'))).toBe(true);
    expect(useBloom.getState().cameraResetNonce).toBe(before + 1);
  });

  it('unknown keys are not handled', () => {
    expect(handleKeyDown(key('x'))).toBe(false);
  });
});

function emptyBuild() {
  useBloom.getState().selectFlower('aster');
  useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [] });
}
const S = () => useBloom.getState();

describe('TKT-003 AC-4: shortcut table per TRD §4.4', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('one table with key caps, Indonesian labels and modes; D/G/M are not wired yet', () => {
    const keys = SHORTCUTS.flatMap((s) => s.keys);
    for (const k of ['1', '2', '3', 'Space', '→', 'Shift+Space', 'Backspace', '←', 'Ctrl/Cmd+Z', 'Ctrl/Cmd+Shift+Z', 'A', 'E', 'H', 'R', 'Esc', '?']) {
      expect(keys).toContain(k);
    }
    expect(keys).not.toContain('D');
    expect(keys).not.toContain('G');
    expect(keys).not.toContain('M');
    const byKey = (k: string) => SHORTCUTS.find((s) => s.keys.includes(k))!;
    expect(byKey('Space').modes).toEqual(['BUILD']);
    expect(byKey('Backspace').modes).toEqual(['BUILD', 'DISASSEMBLE']);
    expect(byKey('E').modes).toEqual(['VIEW', 'BUILD', 'DISASSEMBLE']);
  });

  it('Space / → place next in BUILD only', () => {
    emptyBuild();
    vi.useFakeTimers();
    expect(handleKeyDown(key(' '))).toBe(true);
    vi.advanceTimersByTime(200);
    expect(handleKeyDown(key('ArrowRight'))).toBe(true);
    expect([...S().placed]).toEqual(['base-01', 'stem-01']);
    S().setMode('VIEW');
    vi.advanceTimersByTime(200);
    expect(handleKeyDown(key(' '))).toBe(false);
    expect(S().placed.size).toBe(2);
  });

  it('Space / → are rate-limited to 1 action per 120 ms, auto-repeat included (fake timers)', () => {
    emptyBuild();
    vi.useFakeTimers();
    handleKeyDown(key(' '));
    expect(handleKeyDown(key(' ', { repeat: true }))).toBe(true); // swallowed
    vi.advanceTimersByTime(60);
    handleKeyDown(key('ArrowRight'));
    expect(S().placed.size).toBe(1);
    vi.advanceTimersByTime(60);
    handleKeyDown(key(' ', { repeat: true }));
    expect(S().placed.size).toBe(2);
    for (let i = 0; i < 10; i++) { handleKeyDown(key(' ', { repeat: true })); vi.advanceTimersByTime(10); }
    expect(S().placed.size).toBe(2);
  });

  it('Shift+Space completes the active step', () => {
    emptyBuild();
    for (let i = 0; i < 12; i++) S().placeNext();
    handleKeyDown(key(' ', { shiftKey: true }));
    expect(S().placed.size).toBe(24);
    expect(S().history.at(-1)!.ids).toHaveLength(12);
  });

  it('Backspace / ← / Ctrl+Z / Cmd+Z undo; Ctrl/Cmd+Shift+Z redo', () => {
    emptyBuild();
    S().place(['base-01']);
    S().place(['stem-01']);
    S().place(['stem-02']);
    S().place(['stem-03']);
    handleKeyDown(key('Backspace'));
    handleKeyDown(key('ArrowLeft'));
    handleKeyDown(key('z', { ctrlKey: true }));
    expect(S().placed.size).toBe(1);
    handleKeyDown(key('z', { metaKey: true }));
    expect(S().placed.size).toBe(0);
    handleKeyDown(key('Z', { ctrlKey: true, shiftKey: true }));
    handleKeyDown(key('z', { metaKey: true, shiftKey: true }));
    expect(S().placed.size).toBe(2);
    S().setMode('VIEW');
    expect(handleKeyDown(key('Backspace'))).toBe(false);
    expect(S().placed.size).toBe(2);
  });

  it('ignores keys while focus is in input/textarea', () => {
    emptyBuild();
    const input = document.createElement('input');
    expect(handleKeyDown(key(' ', {}, input))).toBe(false);
    expect(handleKeyDown(key('2', {}, document.createElement('textarea')))).toBe(false);
    expect(S().placed.size).toBe(0);
  });

  it('arrow keys on a focused range slider stay with the slider', () => {
    emptyBuild();
    const range = document.createElement('input');
    range.type = 'range';
    expect(handleKeyDown(key('ArrowLeft', {}, range))).toBe(false);
    expect(handleKeyDown(key('e', {}, range))).toBe(true);
  });

  it('A toggles autoplay in BUILD; Esc stops it', () => {
    emptyBuild();
    handleKeyDown(key('a'));
    expect(S().autoplay).toBe(true);
    handleKeyDown(key('a'));
    expect(S().autoplay).toBe(false);
    handleKeyDown(key('A', { shiftKey: true }));
    expect(S().autoplay).toBe(true);
    handleKeyDown(key('Escape'));
    expect(S().autoplay).toBe(false);
  });

  it('? toggles the help overlay; Esc closes it', () => {
    expect(handleKeyDown(key('?', { shiftKey: true }))).toBe(true);
    expect(S().helpOpen).toBe(true);
    handleKeyDown(key('?', { shiftKey: true }));
    expect(S().helpOpen).toBe(false);
    handleKeyDown(key('?'));
    handleKeyDown(key('Escape'));
    expect(S().helpOpen).toBe(false);
  });
});

describe('TKT-003 AC-7: 1/2/3 switch mode', () => {
  it('1 → VIEW, 2 → BUILD, 3 → DISASSEMBLE from any mode', () => {
    handleKeyDown(key('2'));
    expect(S().mode).toBe('BUILD');
    handleKeyDown(key('3'));
    expect(S().mode).toBe('DISASSEMBLE');
    handleKeyDown(key('1'));
    expect(S().mode).toBe('VIEW');
  });
});

describe('TKT-003 AC-10: H marks the next placeNext target for 1.5 s', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('sets hintId to nextTarget, clears it after 1500 ms; BUILD only', () => {
    vi.useFakeTimers();
    expect(handleKeyDown(key('h'))).toBe(false); // VIEW
    emptyBuild();
    S().placeNext();
    expect(handleKeyDown(key('h'))).toBe(true);
    expect(S().hintId).toBe('stem-01');
    vi.advanceTimersByTime(1499);
    expect(S().hintId).toBe('stem-01');
    vi.advanceTimersByTime(1);
    expect(S().hintId).toBeNull();
  });

  it('a second H restarts the 1.5 s window', () => {
    vi.useFakeTimers();
    emptyBuild();
    handleKeyDown(key('h'));
    vi.advanceTimersByTime(1000);
    handleKeyDown(key('h'));
    vi.advanceTimersByTime(1000);
    expect(S().hintId).toBe('base-01');
    vi.advanceTimersByTime(500);
    expect(S().hintId).toBeNull();
  });
});

describe('TKT-004 AC-5: Esc cancels a drag', () => {
  it('Esc during a drag clears it and places nothing', () => {
    useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [], drag: null });
    useBloom.getState().beginDrag('plate-4x4', 'terracotta');
    useBloom.getState().updateSnap('base-01');
    expect(handleKeyDown(key('Escape'))).toBe(true);
    expect(useBloom.getState().drag).toBeNull();
    expect(useBloom.getState().placed.size).toBe(0);
    expect(SHORTCUTS.find((s) => s.keys[0] === 'Esc')!.label).toMatch(/^Batalkan drag/);
  });
});
