import { describe, expect, it } from 'vitest';
import { activeStep, dependents, isClosed, isRemovable, topoOrder } from './graph';
import { mkBlueprint, mkBrick } from './test-utils';

// base(1) <- a(2) <- b(3); base <- c(2); b,c <- d(4)
const bp = mkBlueprint([
  mkBrick('base-01', 1),
  mkBrick('stem-01', 2, ['base-01']),
  mkBrick('leaf-01', 2, ['base-01']),
  mkBrick('stem-02', 3, ['stem-01']),
  mkBrick('hub-01', 4, ['stem-02', 'leaf-01']),
]);

describe('TKT-001 AC-6: topoOrder respects dependsOn', () => {
  it('lists every brick once, dependencies before dependents', () => {
    const order = topoOrder(bp);
    expect([...order].sort()).toEqual(bp.bricks.map((b) => b.id).sort());
    for (const b of bp.bricks) {
      for (const d of b.dependsOn) expect(order.indexOf(d)).toBeLessThan(order.indexOf(b.id));
    }
  });
  it('is stable: follows blueprint order when unconstrained', () => {
    expect(topoOrder(bp)).toEqual(['base-01', 'stem-01', 'leaf-01', 'stem-02', 'hub-01']);
  });
  it('throws on a cycle', () => {
    const cyc = mkBlueprint([mkBrick('a-01', 1, ['b-01']), mkBrick('b-01', 2, ['a-01'])]);
    expect(() => topoOrder(cyc)).toThrow(/cycle/i);
  });
});

describe('TKT-001 AC-6: dependents', () => {
  it('returns direct dependents only', () => {
    expect(dependents(bp, 'base-01').sort()).toEqual(['leaf-01', 'stem-01']);
    expect(dependents(bp, 'hub-01')).toEqual([]);
  });
});

describe('TKT-001 AC-6: activeStep (PRD FR-20)', () => {
  it('is step 1 when nothing is placed', () => {
    expect(activeStep(bp, new Set())).toBe(1);
  });
  it('is the smallest step with an unplaced brick whose deps are all placed', () => {
    expect(activeStep(bp, new Set(['base-01']))).toBe(2);
    expect(activeStep(bp, new Set(['base-01', 'stem-01']))).toBe(2); // leaf-01 still open at step 2
    expect(activeStep(bp, new Set(['base-01', 'stem-01', 'leaf-01']))).toBe(3);
    expect(activeStep(bp, new Set(['base-01', 'stem-01', 'leaf-01', 'stem-02']))).toBe(4);
  });
  it('recomputes after partial disassembly (FR-33)', () => {
    expect(activeStep(bp, new Set(['base-01', 'leaf-01']))).toBe(2);
  });
  it('is null when everything is placed', () => {
    expect(activeStep(bp, new Set(bp.bricks.map((b) => b.id)))).toBeNull();
  });
});

describe('TKT-001 AC-6: isRemovable', () => {
  const all = new Set(bp.bricks.map((b) => b.id));
  it('is false for a supporting brick whose dependent is placed', () => {
    expect(isRemovable(bp, all, 'base-01')).toBe(false);
    expect(isRemovable(bp, all, 'stem-02')).toBe(false);
  });
  it('is true for a placed brick with no placed dependents', () => {
    expect(isRemovable(bp, all, 'hub-01')).toBe(true);
    expect(isRemovable(bp, new Set(['base-01', 'stem-01']), 'stem-01')).toBe(true);
  });
  it('is false for a brick that is not placed', () => {
    expect(isRemovable(bp, new Set(['base-01']), 'stem-01')).toBe(false);
  });
});

describe('TKT-001 AC-6: isClosed', () => {
  it('accepts dependency-closed sets', () => {
    expect(isClosed(bp, new Set())).toBe(true);
    expect(isClosed(bp, new Set(['base-01', 'leaf-01']))).toBe(true);
  });
  it('detects a set that is not dependency-closed', () => {
    expect(isClosed(bp, new Set(['stem-01']))).toBe(false);
    expect(isClosed(bp, new Set(['base-01', 'stem-01', 'hub-01']))).toBe(false);
  });
  it('rejects unknown ids', () => {
    expect(isClosed(bp, new Set(['base-01', 'nope-01']))).toBe(false);
  });
});
