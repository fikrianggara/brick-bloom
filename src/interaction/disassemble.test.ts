// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { activeStep, dependents, topoOrder } from '../domain/graph';
import { activeStepPlaceable } from '../state/selectors';
import { useBloom } from '../state/store';
import { BLOCKED_TIP, clickBrick, removability } from './disassemble';
import { handleKeyDown, resetShortcuts, SHORTCUTS } from './shortcuts';

const S = () => useBloom.getState();
const key = (k: string, init: KeyboardEventInit = {}) => handleKeyDown(new KeyboardEvent('keydown', { key: k, ...init }));

beforeEach(() => {
  S().selectFlower('aster');
  resetShortcuts();
});
afterEach(() => useBloom.setState({ mode: 'VIEW' }));

describe('TKT-005 AC-1: DISASSEMBLE click removes removable bricks only', () => {
  it('removability: petal removable, hub blocked; null outside DISASSEMBLE or for unplaced ids', () => {
    expect(removability('petal-L1-01')).toBeNull(); // VIEW
    S().setMode('DISASSEMBLE');
    expect(removability('petal-L1-01')).toBe('removable');
    expect(removability('hub-01')).toBe('blocked');
    expect(removability('base-01')).toBe('blocked');
    S().remove(['petal-L1-01']);
    expect(removability('petal-L1-01')).toBeNull();
  });

  it('clicking a removable brick removes it as one command', () => {
    S().setMode('DISASSEMBLE');
    expect(clickBrick('petal-L1-01')).toBe(true);
    expect(S().placed.has('petal-L1-01')).toBe(false);
    expect(S().history).toEqual([{ type: 'remove', ids: ['petal-L1-01'] }]);
    S().undo();
    expect(S().placed.has('petal-L1-01')).toBe(true);
  });

  it('clicking a supporting brick is ignored', () => {
    S().setMode('DISASSEMBLE');
    expect(clickBrick('hub-01')).toBe(false);
    expect(S().placed.size).toBe(36);
    expect(S().history).toHaveLength(0);
  });

  it('click does nothing outside DISASSEMBLE', () => {
    expect(clickBrick('petal-L1-01')).toBe(false);
    S().setMode('BUILD');
    expect(clickBrick('petal-L1-01')).toBe(false);
    expect(S().placed.size).toBe(36);
  });

  it('blocked tooltip text', () => {
    expect(BLOCKED_TIP).toBe('Lepas dulu brick di atasnya');
  });

  it('a brick becomes removable once its dependents are removed', () => {
    S().setMode('DISASSEMBLE');
    const bp = S().blueprint!;
    for (const d of dependents(bp, 'hub-01').reverse()) {
      for (const dd of dependents(bp, d)) clickBrick(dd);
      clickBrick(d);
    }
    expect(removability('hub-01')).toBe('removable');
  });
});

describe('TKT-005 AC-2: removeAll in reverse topoOrder as one Command', () => {
  it('D in DISASSEMBLE removes everything; one undo restores the whole flower', () => {
    S().setMode('DISASSEMBLE');
    expect(key('d')).toBe(true);
    expect(S().placed.size).toBe(0);
    expect(S().history).toHaveLength(1);
    expect(S().history[0]).toEqual({ type: 'remove', ids: [...topoOrder(S().blueprint!)].reverse() });
    S().undo();
    expect(S().placed.size).toBe(36);
  });

  it('after a partial disassembly, removeAll lists only still-placed ids in reverse topoOrder', () => {
    S().setMode('DISASSEMBLE');
    clickBrick('petal-L1-01');
    S().removeAll();
    const expected = topoOrder(S().blueprint!).filter((id) => id !== 'petal-L1-01').reverse();
    expect(S().history.at(-1)).toEqual({ type: 'remove', ids: expected });
  });

  it('D works in VIEW too, not in BUILD', () => {
    expect(key('d')).toBe(true);
    expect(S().placed.size).toBe(0);
    S().selectFlower('aster');
    S().setMode('BUILD');
    expect(key('d')).toBe(false);
    expect(S().placed.size).toBe(36);
  });

  it('D row is in the shortcut table (shown by the ? overlay)', () => {
    const row = SHORTCUTS.find((r) => r.keys.includes('D'))!;
    expect(row.label).toBe('Bongkar semua');
    expect(row.modes).toEqual(['VIEW', 'DISASSEMBLE']);
  });
});

describe('TKT-005 AC-3: activeStep recomputed after partial disassembly (FR-20/FR-33)', () => {
  it('removing a petal makes its step active again in BUILD; placeNext refills it', () => {
    const bp = S().blueprint!;
    S().setMode('DISASSEMBLE');
    expect(activeStep(bp, S().placed)).toBeNull();
    clickBrick('center-01');
    clickBrick('petal-L1-03');
    S().setMode('BUILD');
    const petalStep = bp.bricks.find((b) => b.id === 'petal-L1-03')!.step;
    expect(activeStep(bp, S().placed)).toBe(petalStep);
    expect(activeStepPlaceable(bp, S().placed)).toEqual(['petal-L1-03']);
    S().placeNext();
    expect(S().placed.has('petal-L1-03')).toBe(true);
    S().placeNext();
    expect(S().placed.size).toBe(36);
  });
});
