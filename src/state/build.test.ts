import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { topoOrder } from '../domain/graph';
import { nextTarget, stepLabel } from './selectors';
import { HISTORY_CAP, useBloom } from './store';

const S = () => useBloom.getState();
const bp = () => S().blueprint!;

/** Start BUILD from an empty board (history cleared). */
function emptyBuild() {
  S().selectFlower('aster');
  useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [] });
}

beforeEach(emptyBuild);
afterEach(() => { vi.restoreAllMocks(); });

describe('TKT-003 AC-1: place/remove reject non-closed results', () => {
  it('place of a brick whose dependency is missing is a no-op', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const before = S();
    S().place(['stem-01']);
    expect(S().placed).toBe(before.placed);
    expect(S().history).toBe(before.history);
  });

  it('place of a closed set records one command', () => {
    S().place(['base-01', 'stem-01']);
    expect([...S().placed].sort()).toEqual(['base-01', 'stem-01']);
    expect(S().history).toEqual([{ type: 'place', ids: ['base-01', 'stem-01'] }]);
  });

  it('remove of a brick that still supports a placed brick is a no-op', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    S().place(['base-01', 'stem-01']);
    const placed = S().placed;
    S().remove(['base-01']);
    expect(S().placed).toBe(placed);
    expect(S().history).toHaveLength(1);
  });

  it('remove of a leaf brick works; unknown / already-absent ids are a no-op', () => {
    S().place(['base-01', 'stem-01']);
    S().remove(['stem-01']);
    expect([...S().placed]).toEqual(['base-01']);
    const placed = S().placed;
    S().remove(['stem-01']);
    S().place([]);
    S().place(['nope']);
    expect(S().placed).toBe(placed);
    expect(S().history).toHaveLength(2);
  });
});

describe('TKT-003 AC-2: placeNext and completeStep', () => {
  it('placeNext places the first brick of the active step in topoOrder', () => {
    const order = topoOrder(bp());
    for (let i = 0; i < 5; i++) S().placeNext();
    expect([...S().placed]).toEqual(order.slice(0, 5));
    // step 4 holds leaf-01 and stem-03; topoOrder puts leaf-01 first
    expect(order.slice(3, 5)).toEqual(['leaf-01', 'stem-03']);
    expect(nextTarget(bp(), S().placed)).toBe('stem-04');
  });

  it('placeNext until complete places all 25, then becomes a no-op', () => {
    for (let i = 0; i < 30; i++) S().placeNext();
    expect(S().placed.size).toBe(25);
    expect(S().history).toHaveLength(25);
    expect(nextTarget(bp(), S().placed)).toBeNull();
  });

  it('completeStep places the rest of the active step as ONE command', () => {
    for (let i = 0; i < 12; i++) S().placeNext(); // through hub-01 (step 10)
    expect(S().placed.has('hub-01')).toBe(true);
    S().placeNext(); // first petal of step 11
    S().completeStep();
    const last = S().history.at(-1)!;
    expect(last.type).toBe('place');
    expect(last.ids).toHaveLength(11);
    expect(last.ids.every((id) => id.startsWith('petal-L1-'))).toBe(true);
    S().undo();
    expect(S().placed.size).toBe(13);
  });

  it('completeStep on a complete flower is a no-op', () => {
    S().selectFlower('aster');
    const h = S().history;
    S().completeStep();
    expect(S().history).toBe(h);
  });
});

describe('TKT-003 AC-3: undo/redo, cap 200, redo cleared', () => {
  it('undo/redo a single command', () => {
    S().placeNext();
    S().placeNext();
    S().undo();
    expect([...S().placed]).toEqual(['base-01']);
    expect(S().future).toEqual([{ type: 'place', ids: ['stem-01'] }]);
    S().redo();
    expect([...S().placed]).toEqual(['base-01', 'stem-01']);
    expect(S().future).toEqual([]);
  });

  it('undo/redo a grouped command', () => {
    S().completeStep(); // base
    S().place(['stem-01', 'stem-02']);
    S().undo();
    expect([...S().placed]).toEqual(['base-01']);
    S().redo();
    expect(S().placed.size).toBe(3);
  });

  it('undo of a remove restores the bricks', () => {
    S().place(['base-01', 'stem-01']);
    S().remove(['stem-01']);
    S().undo();
    expect(S().placed.has('stem-01')).toBe(true);
    S().redo();
    expect(S().placed.has('stem-01')).toBe(false);
  });

  it('undo/redo on empty stacks are no-ops', () => {
    const s = S();
    s.undo();
    s.redo();
    expect(S().placed).toBe(s.placed);
  });

  it('a new action clears the redo stack', () => {
    S().placeNext();
    S().placeNext();
    S().undo();
    expect(S().future).toHaveLength(1);
    S().placeNext();
    expect(S().future).toEqual([]);
  });

  it('history is capped at 200 (oldest dropped)', () => {
    expect(HISTORY_CAP).toBe(200);
    S().place(['base-01']);
    for (let i = 0; i < 110; i++) {
      S().place(['stem-01']);
      S().remove(['stem-01']);
    }
    expect(S().history).toHaveLength(200);
    expect(S().history[0]).toEqual({ type: 'place', ids: ['stem-01'] });
  });

  it('removeAll removes every placed brick as one undoable command', () => {
    S().selectFlower('aster');
    S().removeAll();
    expect(S().placed.size).toBe(0);
    expect(S().history).toHaveLength(1);
    S().undo();
    expect(S().placed.size).toBe(25);
  });

  it('selectFlower resets history, future and autoplay', () => {
    S().placeNext();
    S().undo();
    useBloom.setState({ autoplay: true });
    S().selectFlower('aster');
    expect(S().history).toEqual([]);
    expect(S().future).toEqual([]);
    expect(S().autoplay).toBe(false);
  });
});

describe('TKT-003 AC-7: setMode', () => {
  it('switches mode and stops autoplay when leaving BUILD', () => {
    useBloom.setState({ autoplay: true });
    S().setMode('VIEW');
    expect(S().mode).toBe('VIEW');
    expect(S().autoplay).toBe(false);
    S().setMode('DISASSEMBLE');
    expect(S().mode).toBe('DISASSEMBLE');
  });
});

describe('TKT-003 AC-9: step labels', () => {
  it.each([
    [1, 'Dasar'],
    [2, 'Batang'],
    [4, 'Daun + Batang'],
    [10, 'Hub'],
    [11, 'Kelopak lapis 1'],
    [12, 'Tengah'],
  ])('step %i → %s', (step, label) => {
    expect(stepLabel(bp(), step)).toBe(label);
  });
});
