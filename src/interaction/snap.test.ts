import { describe, expect, it } from 'vitest';
import { ghostPlanePoint, pickSlot, rayPlaneY, snapRadiusPx, TIE_PX, type SlotCandidate } from './snap';

const c = (id: string, x: number, y: number, depth = 10): SlotCandidate => ({ id, screen: { x, y }, depth });

describe('TKT-004 AC-1: pickSlot picks the nearest slot within the radius', () => {
  it('returns the nearest candidate inside the radius', () => {
    const cands = [c('a', 130, 100), c('b', 110, 100), c('c', 300, 300)];
    expect(pickSlot({ x: 100, y: 100 }, cands, 40)).toBe('b');
  });

  it('distance exactly at the radius still snaps; beyond it does not', () => {
    expect(pickSlot({ x: 0, y: 0 }, [c('a', 30, 40)], 50)).toBe('a');
    expect(pickSlot({ x: 0, y: 0 }, [c('a', 30, 40)], 49.9)).toBeNull();
  });

  it('no candidate within the radius ⇒ null (also for an empty list)', () => {
    expect(pickSlot({ x: 0, y: 0 }, [c('a', 100, 0), c('b', 0, 100)], 64)).toBeNull();
    expect(pickSlot({ x: 0, y: 0 }, [], 64)).toBeNull();
  });

  it('distances closer than 4 px: the smaller depth (closest to the camera) wins', () => {
    const near = c('near', 13, 0, 5); // 13 px away, close to the camera
    const far = c('far', 10, 0, 9); // 10 px away, deeper
    expect(pickSlot({ x: 0, y: 0 }, [far, near], 40)).toBe('near');
    expect(pickSlot({ x: 0, y: 0 }, [near, far], 40)).toBe('near');
  });

  it('a gap of 4 px or more: the nearer one wins regardless of depth', () => {
    expect(TIE_PX).toBe(4);
    const near = c('near', 14, 0, 5);
    const far = c('far', 10, 0, 9);
    expect(pickSlot({ x: 0, y: 0 }, [near, far], 40)).toBe('far');
  });

  it('a tie candidate outside the radius is ignored', () => {
    const inside = c('in', 38, 0, 9);
    const outside = c('out', 41, 0, 1);
    expect(pickSlot({ x: 0, y: 0 }, [inside, outside], 40)).toBe('in');
  });
});

describe('TKT-004 AC-2: radiusPx = clamp(0.6 × on-screen stud width, 24, 64)', () => {
  it.each([
    [10, 24],
    [40, 24],
    [50, 30],
    [100, 60],
    [106.666, 64],
    [500, 64],
  ])('stud %f px ⇒ radius %f px', (stud, r) => {
    expect(snapRadiusPx(stud)).toBeCloseTo(r, 2);
  });
});

describe('TKT-004 AC-9: ghost follows the cursor ray on the horizontal plane of the nearest candidate', () => {
  it('rayPlaneY intersects a ray with the plane y = h', () => {
    const p = rayPlaneY({ origin: { x: 0, y: 10, z: 0 }, dir: { x: 1, y: -1, z: 0 } }, 4);
    expect(p).toEqual({ x: 6, y: 4, z: 0 });
  });

  it('rayPlaneY: parallel or pointing away from the plane ⇒ null', () => {
    expect(rayPlaneY({ origin: { x: 0, y: 10, z: 0 }, dir: { x: 1, y: 0, z: 0 } }, 4)).toBeNull();
    expect(rayPlaneY({ origin: { x: 0, y: 10, z: 0 }, dir: { x: 0, y: 1, z: 0 } }, 4)).toBeNull();
  });

  it('uses the height of the candidate nearest to the cursor on screen', () => {
    const ray = { origin: { x: 0, y: 20, z: 10 }, dir: { x: 0, y: -1, z: -1 } };
    const cands = [
      { screen: { x: 300, y: 300 }, world: { x: 0, y: 2, z: 0 } },
      { screen: { x: 105, y: 100 }, world: { x: 5, y: 8, z: 5 } },
    ];
    const p = ghostPlanePoint({ x: 100, y: 100 }, ray, cands)!;
    expect(p.y).toBeCloseTo(8);
    expect(p).toEqual(rayPlaneY(ray, 8));
    expect(p.z).toBeCloseTo(-2);
  });

  it('no candidates or no intersection ⇒ null', () => {
    const ray = { origin: { x: 0, y: 20, z: 10 }, dir: { x: 0, y: -1, z: -1 } };
    expect(ghostPlanePoint({ x: 0, y: 0 }, ray, [])).toBeNull();
    const up = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 1, z: 0 } };
    expect(ghostPlanePoint({ x: 0, y: 0 }, up, [{ screen: { x: 0, y: 0 }, world: { x: 0, y: -1, z: 0 } }])).toBeNull();
  });
});
