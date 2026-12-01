import { describe, expect, it } from 'vitest';
import { add, length, normalize, polar, rotateYXZ, scale } from './vec';

const close = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => {
  expect(a.x).toBeCloseTo(b.x);
  expect(a.y).toBeCloseTo(b.y);
  expect(a.z).toBeCloseTo(b.z);
};

describe('TKT-001 AC-4: vector helpers used by the generator', () => {
  it('polar(r, angle) matches rotation about Y of +z (angle 0 = +z, 90 = +x)', () => {
    close(polar(2, 0), { x: 0, y: 0, z: 2 });
    close(polar(2, 90), { x: 2, y: 0, z: 0 });
    close(rotateYXZ({ x: 0, y: 0, z: 1 }, { x: 0, y: 90, z: 0 }), polar(1, 90));
  });
  it('rot.x = -tilt lifts local +z upward', () => {
    close(rotateYXZ({ x: 0, y: 0, z: 1 }, { x: -90, y: 0, z: 0 }), { x: 0, y: 1, z: 0 });
    close(rotateYXZ({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 90 }), { x: 0, y: 1, z: 0 });
  });
  it('add, scale, normalize, length', () => {
    expect(add({ x: 1, y: 2, z: 3 }, { x: 1, y: 1, z: 1 })).toEqual({ x: 2, y: 3, z: 4 });
    expect(scale({ x: 1, y: 2, z: 3 }, 2)).toEqual({ x: 2, y: 4, z: 6 });
    expect(length(normalize({ x: 3, y: 4, z: 0 }))).toBeCloseTo(1);
    expect(normalize({ x: 0, y: 0, z: 0 })).toEqual({ x: 0, y: 0, z: 0 });
  });
});
