import { describe, expect, it } from 'vitest';
import { explodedPos } from './explode';
import type { PlacedBrick } from './types';

const brick: PlacedBrick = {
  id: 'leaf-01', partId: 'leaf-1x4', color: 'dark-green',
  pos: { x: 1, y: 2, z: 3 }, rot: { x: -30, y: 0, z: 0 }, step: 4, dependsOn: ['stem-02'],
  insertDir: { x: 0, y: 0, z: -1 }, explodeDir: { x: 0, y: 0, z: 1 }, explodeDist: 1.5, group: 'leaf',
};

describe('TKT-001 AC-7: explodedPos', () => {
  it('explodedPos(b, 0) equals pos', () => {
    expect(explodedPos(brick, 0)).toEqual(brick.pos);
  });
  it('explodedPos(b, 1) equals pos + explodeDir * explodeDist', () => {
    expect(explodedPos(brick, 1)).toEqual({ x: 1, y: 2, z: 4.5 });
  });
  it('interpolates linearly for 0 < f < 1', () => {
    expect(explodedPos(brick, 0.5).z).toBeCloseTo(3.75);
  });
});
