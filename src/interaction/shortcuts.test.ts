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
  useBloom.setState({ helpOpen: false, hintId: null, settingsOpen: false, resumeOffer: null, galleryOpen: false });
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

  // TKT-006 (intentional change): G and M are wired now, completing the TRD §4.4 table.
  it('one table with key caps, Indonesian labels and modes (D joined in TKT-005, G/M in TKT-006)', () => {
    const keys = SHORTCUTS.flatMap((s) => s.keys);
    for (const k of ['1', '2', '3', 'Space', '→', 'Shift+Space', 'Backspace', '←', 'Ctrl/Cmd+Z', 'Ctrl/Cmd+Shift+Z', 'A', 'E', 'H', 'R', 'Esc', '?', 'D', 'G', 'M']) {
      expect(keys).toContain(k);
    }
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

describe('TKT-006 polish b: shortcuts are blocked while a dialog is open', () => {
  it('resume dialog open: E/Space/1 do nothing, Esc still runs', () => {
    useBloom.setState({ mode: 'BUILD', placed: new Set(), resumeOffer: { placedIds: ['base-01'], explode: 0 }, autoplay: true });
    expect(handleKeyDown(key('e'))).toBe(false);
    expect(handleKeyDown(key(' '))).toBe(false);
    expect(handleKeyDown(key('1'))).toBe(false);
    expect(useBloom.getState().explode).toBe(0);
    expect(useBloom.getState().placed.size).toBe(0);
    expect(useBloom.getState().mode).toBe('BUILD');
    expect(handleKeyDown(key('Escape'))).toBe(true);
    expect(useBloom.getState().autoplay).toBe(false);
    expect(useBloom.getState().resumeOffer).not.toBeNull(); // the user must choose
    useBloom.setState({ resumeOffer: null });
  });

  it('help overlay open: only Esc and ? (which close it) work', () => {
    useBloom.setState({ helpOpen: true });
    expect(handleKeyDown(key('e'))).toBe(false);
    expect(handleKeyDown(key('g'))).toBe(false);
    expect(handleKeyDown(key('2'))).toBe(false);
    expect(useBloom.getState().mode).toBe('VIEW');
    expect(handleKeyDown(key('?', { shiftKey: true }))).toBe(true);
    expect(useBloom.getState().helpOpen).toBe(false);
    useBloom.setState({ helpOpen: true });
    handleKeyDown(key('Escape'));
    expect(useBloom.getState().helpOpen).toBe(false);
  });

  it('settings popover open: only Esc (closes it)', () => {
    useBloom.setState({ settingsOpen: true });
    expect(handleKeyDown(key('m'))).toBe(false);
    expect(useBloom.getState().settings.muted).toBe(false);
    handleKeyDown(key('Escape'));
    expect(useBloom.getState().settingsOpen).toBe(false);
  });
});

describe('TKT-006 AC-2: G opens the gallery from any mode', () => {
  it.each(['VIEW', 'BUILD', 'DISASSEMBLE'] as const)('from %s; autoplay and drag stop; G or Esc returns to the flower', (mode) => {
    useBloom.setState({ mode, autoplay: mode === 'BUILD', placed: new Set() });
    expect(handleKeyDown(key('g'))).toBe(true);
    expect(useBloom.getState().galleryOpen).toBe(true);
    expect(useBloom.getState().autoplay).toBe(false);
    expect(handleKeyDown(key('e'))).toBe(false); // flower shortcuts are off in the gallery
    expect(handleKeyDown(key('g'))).toBe(true);
    expect(useBloom.getState().galleryOpen).toBe(false);
    expect(useBloom.getState().mode).toBe(mode);
    handleKeyDown(key('g'));
    handleKeyDown(key('Escape'));
    expect(useBloom.getState().galleryOpen).toBe(false);
  });

  it('without a flower the gallery cannot be closed', () => {
    useBloom.setState({ blueprint: null, flowerId: null, galleryOpen: true });
    handleKeyDown(key('g'));
    handleKeyDown(key('Escape'));
    expect(useBloom.getState().galleryOpen).toBe(true);
  });

  it('G and M rows are in the table (shown by the ? overlay)', () => {
    expect(SHORTCUTS.find((r) => r.keys[0] === 'G')).toMatchObject({ label: 'Galeri', modes: ['VIEW', 'BUILD', 'DISASSEMBLE'] });
    expect(SHORTCUTS.find((r) => r.keys[0] === 'M')).toMatchObject({ label: 'Suara (bisu/aktif)', modes: ['VIEW', 'BUILD', 'DISASSEMBLE'] });
  });
});

describe('TKT-006 AC-4: M toggles mute (also from the gallery)', () => {
  it('M flips settings.muted', () => {
    useBloom.setState({ settings: { muted: false, reducedMotion: null } });
    expect(handleKeyDown(key('m'))).toBe(true);
    expect(useBloom.getState().settings.muted).toBe(true);
    useBloom.setState({ galleryOpen: true });
    handleKeyDown(key('M', { shiftKey: true }));
    expect(useBloom.getState().settings.muted).toBe(false);
    useBloom.setState({ galleryOpen: false });
  });
});
