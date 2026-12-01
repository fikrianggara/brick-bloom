import { describe, expect, it } from 'vitest';
import { mkBlueprint, mkBrick } from './test-utils';
import type { PlacedBrick } from './types';
import { validateBlueprint } from './validate';

// A small valid model: plate-4x4 base with a 2-brick round stem.
function valid(): PlacedBrick[] {
  return [
    mkBrick('base-01', 1, [], { partId: 'plate-4x4', color: 'terracotta', pos: { x: 0.5, y: 0, z: 0.5 }, group: 'base' }),
    mkBrick('stem-01', 2, ['base-01'], { pos: { x: 0, y: 0.4, z: 0 } }),
    mkBrick('stem-02', 3, ['stem-01'], { pos: { x: 0, y: 1.6, z: 0 } }),
  ];
}
const codes = (bricks: PlacedBrick[]) => validateBlueprint(mkBlueprint(bricks)).map((i) => i.code);
const petal = (id: string, pos = { x: 3, y: 2, z: 0 }) =>
  mkBrick(id, 4, ['stem-02'], { partId: 'petal-1x2', color: 'white', pos, rot: { x: -10, y: 0, z: 0 }, group: 'head' });

describe('TKT-001 AC-5: validateBlueprint V01-V09 negatives', () => {
  it('valid fixture has no issues', () => {
    expect(validateBlueprint(mkBlueprint(valid()))).toEqual([]);
  });

  it('V01: unknown partId or color', () => {
    const b = valid();
    b[2] = { ...b[2]!, partId: 'brick-9x9' as never };
    expect(codes(b)).toContain('V01');
    const c = valid();
    c[2] = { ...c[2]!, color: 'teal' as never };
    expect(codes(c)).toContain('V01');
  });

  it('V02: duplicate ids', () => {
    const b = valid();
    b.push(mkBrick('stem-02', 4, ['stem-01'], { pos: { x: 0, y: 2.8, z: 0 } }));
    expect(codes(b)).toContain('V02');
  });

  it('V03: dependsOn references an unknown id', () => {
    const b = valid();
    b[2] = { ...b[2]!, dependsOn: ['ghost-01'] };
    expect(codes(b)).toContain('V03');
  });

  it('V03: dependency cycle', () => {
    const b = valid();
    b[1] = { ...b[1]!, dependsOn: ['base-01', 'stem-02'] };
    expect(codes(b)).toContain('V03');
  });

  it('V04: step not greater than a dependency step', () => {
    const b = valid();
    b[2] = { ...b[2]!, step: 2 };
    expect(codes(b)).toContain('V04');
  });

  it('V05: empty dependsOn outside step 1', () => {
    const b = valid();
    b[2] = { ...b[2]!, dependsOn: [] };
    expect(codes(b)).toContain('V05');
  });

  it('V06: grid invariant (stud alignment, plate height, rotation)', () => {
    const offGrid = valid();
    offGrid[0] = { ...offGrid[0]!, pos: { x: 0, y: 0, z: 0.5 } };
    expect(codes(offGrid)).toContain('V06');
    const offY = valid();
    offY[2] = { ...offY[2]!, pos: { x: 0, y: 1.7, z: 0 } };
    expect(codes(offY)).toContain('V06');
    const badRot = valid();
    badRot[2] = { ...badRot[2]!, rot: { x: 0, y: 45, z: 0 } };
    expect(codes(badRot)).toContain('V06');
    const tilted = valid();
    tilted[2] = { ...tilted[2]!, rot: { x: 10, y: 0, z: 0 } };
    expect(codes(tilted)).toContain('V06');
  });

  it('V06: rotation by 90 swaps footprint axes', () => {
    const b = valid();
    b.push(mkBrick('plate-01', 4, ['stem-02'], { partId: 'plate-1x2', pos: { x: 0.5, y: 2.8, z: 0 }, rot: { x: 0, y: 90, z: 0 } }));
    expect(codes(b)).toEqual([]);
    b[3] = { ...b[3]!, rot: { x: 0, y: 0, z: 0 } };
    expect(codes(b)).toContain('V06');
  });

  it('V07: overlapping grid AABBs', () => {
    const b = valid();
    b.push(mkBrick('stem-03', 4, ['stem-02'], { pos: { x: 0, y: 2.0, z: 0 } }));
    expect(codes(b)).toContain('V07');
  });

  it('V07: touching grid parts (shared face) are not a collision', () => {
    const b = valid();
    b.push(mkBrick('stem-03', 4, ['stem-02'], { pos: { x: 1, y: 1.6, z: 0 } }));
    expect(codes(b)).not.toContain('V07');
  });

  it('V07: free parts whose bounding spheres overlap beyond 15% tolerance', () => {
    const b = [...valid(), petal('petal-L1-01'), petal('petal-L1-02', { x: 3.3, y: 2, z: 0 })];
    expect(codes(b)).toContain('V07');
    const apart = [...valid(), petal('petal-L1-01'), petal('petal-L1-02', { x: 6, y: 2, z: 0 })];
    expect(codes(apart)).not.toContain('V07');
  });

  it('V08: more than 400 bricks', () => {
    const b: PlacedBrick[] = [mkBrick('base-01', 1, [], { pos: { x: 0, y: 0, z: 0 } })];
    for (let i = 1; i <= 400; i++) {
      b.push(mkBrick(`stem-${i}`, i + 1, [b[i - 1]!.id], { pos: { x: 0, y: 1.2 * i, z: 0 } }));
    }
    expect(b).toHaveLength(401);
    expect(codes(b)).toContain('V08');
    expect(codes(b.slice(0, 400))).not.toContain('V08');
  });

  it('V09: insertDir / explodeDir must be unit vectors', () => {
    const b = valid();
    b[2] = { ...b[2]!, insertDir: { x: 0, y: -2, z: 0 } };
    expect(codes(b)).toContain('V09');
    const c = valid();
    c[2] = { ...c[2]!, explodeDir: { x: 0, y: 0, z: 0 } };
    expect(codes(c)).toContain('V09');
  });

  it('issues carry the offending brick id and a message', () => {
    const b = valid();
    b[2] = { ...b[2]!, dependsOn: [] };
    const issue = validateBlueprint(mkBlueprint(b)).find((i) => i.code === 'V05');
    expect(issue).toMatchObject({ code: 'V05', brickId: 'stem-02' });
    expect(issue!.message.length).toBeGreaterThan(0);
  });
});
