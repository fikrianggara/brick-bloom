import { describe, expect, it } from 'vitest';
import { explodedBounds, explodedPos, explodeOffsets } from './explode';
import { buildFlower } from './generator/buildFlower';
import { aster } from './presets/aster';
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
  it('for a root brick (no blueprint context): explodedPos(b, 1) equals pos + explodeDir * explodeDist', () => {
    expect(explodedPos(brick, 1)).toEqual({ x: 1, y: 2, z: 4.5 });
  });
  it('interpolates linearly for 0 < f < 1', () => {
    expect(explodedPos(brick, 0.5).z).toBeCloseTo(3.75);
  });
});

const bp = buildFlower(aster);
const byId = new Map(bp.bricks.map((b) => [b.id, b]));
const at = (id: string, f: number) => explodedPos(byId.get(id)!, f, bp.bricks);

describe('TKT-001 AC-7: hierarchical explode keeps assemblies together', () => {
  it('explodedPos(b, 0, bricks) equals pos for every brick', () => {
    for (const b of bp.bricks) expect(explodedPos(b, 0, bp.bricks)).toEqual(b.pos);
  });

  it("a petal's vertical offset equals the hub's", () => {
    const hubDy = at('hub-01', 1).y - byId.get('hub-01')!.pos.y;
    expect(hubDy).toBeGreaterThan(0);
    for (const b of bp.bricks.filter((x) => x.id.startsWith('petal-'))) {
      expect(explodedPos(b, 1, bp.bricks).y - b.pos.y).toBeCloseTo(hubDy);
    }
  });

  it('a leaf rides with its stem segment and moves radially by its explodeDist', () => {
    const leaf = byId.get('leaf-02')!;
    const stem = byId.get(leaf.dependsOn[0]!)!;
    const p = explodedPos(leaf, 1, bp.bricks);
    expect(p.y - leaf.pos.y).toBeCloseTo(at(stem.id, 1).y - stem.pos.y);
    expect(Math.hypot(p.x - leaf.pos.x, p.z - leaf.pos.z)).toBeCloseTo(leaf.explodeDist);
  });

  it('collinear chains are not compounded: stem/hub/center reach their own explodeDist', () => {
    for (const id of ['stem-01', 'stem-08', 'hub-01', 'center-01']) {
      const b = byId.get(id)!;
      expect(at(id, 1).y - b.pos.y).toBeCloseTo(b.explodeDist);
    }
  });

  it('offsets are memoized per bricks array and scale linearly with f', () => {
    expect(explodeOffsets(bp.bricks)).toBe(explodeOffsets(bp.bricks));
    const petal = byId.get('petal-L1-01')!;
    for (const k of ['x', 'y', 'z'] as const) {
      expect(at(petal.id, 0.5)[k] - petal.pos[k]).toBeCloseTo((at(petal.id, 1)[k] - petal.pos[k]) / 2);
    }
  });

  it('explodedBounds contains every brick at f = 1 and extends above the assembled bounds', () => {
    const eb = explodedBounds(bp.bricks);
    for (const b of bp.bricks) {
      const p = explodedPos(b, 1, bp.bricks);
      expect(p.y).toBeLessThanOrEqual(eb.max.y);
      expect(p.y).toBeGreaterThanOrEqual(eb.min.y);
    }
    expect(eb.max.y).toBeGreaterThan(bp.bounds.max.y);
  });
});

describe('TKT-002 AC-4: explode=1 keeps the head together', () => {
  it('every petal is above the hub original position and the hub stays in its stem column', () => {
    const hub = byId.get('hub-01')!;
    for (const b of bp.bricks.filter((x) => x.id.startsWith('petal-'))) {
      expect(explodedPos(b, 1, bp.bricks).y).toBeGreaterThan(hub.pos.y);
    }
    const h = at('hub-01', 1);
    expect(h.x).toBeCloseTo(hub.pos.x);
    expect(h.z).toBeCloseTo(hub.pos.z);
  });
});

describe('TKT-006 polish e: explodedBounds at an explode factor', () => {
  const bp = buildFlower(aster);
  it('f = 0 is the assembled bounds, f = 1 the default, and bounds grow with f', () => {
    const b0 = explodedBounds(bp.bricks, 0);
    for (const k of ['x', 'y', 'z'] as const) {
      expect(b0.min[k]).toBeCloseTo(bp.bounds.min[k]);
      expect(b0.max[k]).toBeCloseTo(bp.bounds.max[k]);
    }
    expect(explodedBounds(bp.bricks, 1)).toEqual(explodedBounds(bp.bricks));
    expect(explodedBounds(bp.bricks, 0.5).max.y).toBeGreaterThan(b0.max.y);
    expect(explodedBounds(bp.bricks, 0.5).max.y).toBeLessThan(explodedBounds(bp.bricks).max.y);
  });
});
