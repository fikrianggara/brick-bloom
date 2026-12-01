import { describe, expect, it } from 'vitest';
import { explodedPos } from '../explode';
import { fingerprint } from '../fingerprint';
import { PARTS } from '../parts';
import { aster } from '../presets/aster';
import { PRESETS } from '../presets';
import { EPS, PLATE_H } from '../units';
import { validateBlueprint } from '../validate';
import { length } from '../vec';
import { buildFlower } from './buildFlower';
import type { FlowerParams } from './params';

const ID_PATTERN = /^(base|stem|leaf|hub|petal-L\d+|center)-\d{2}$/;
const isInt = (v: number) => Math.abs(v - Math.round(v)) < EPS;

// TKT-006 polish d (intentional change): the Aster center is a 12-plate round-plate-1x1 disc
// (rings 2) that covers the petal bases, so the petals visibly attach to the hub.
describe('TKT-001 AC-4: Aster preset params match TRD §3.1', () => {
  it('is registered and matches the table row exactly', () => {
    expect(PRESETS.aster).toBe(aster);
    expect(aster).toEqual<FlowerParams>({
      id: 'aster',
      name: 'Aster',
      base: { part: 'plate-4x4', color: 'terracotta' },
      stem: { height: 8, color: 'dark-green' },
      leaves: [
        { atStemIndex: 2, side: 0, part: 'leaf-1x4', color: 'dark-green', tilt: 30 },
        { atStemIndex: 5, side: 180, part: 'leaf-1x4', color: 'dark-green', tilt: 30 },
      ],
      head: {
        hub: { color: 'yellow' },
        layers: [{ count: 12, part: 'petal-1x2', color: 'white', radius: 1.0, tilt: 10, phase: 0, yOffset: 0 }],
        center: { part: 'round-plate-1x1', color: 'yellow', rings: 2 },
      },
    });
  });
});

describe('TKT-001 AC-4: buildFlower(aster) deterministic', () => {
  const a = buildFlower(aster);
  const b = buildFlower(aster);

  it('two calls are deep-equal with the same fingerprint', () => {
    expect(a).toEqual(b);
    expect(a.fingerprint).toBe(b.fingerprint);
    expect(a.fingerprint).toBe(fingerprint(a.bricks));
    expect(a.fingerprint).toMatch(/^[0-9a-f]{8}$/);
  });

  it('produces 36 bricks with DBD §3.3 ids, unique', () => {
    expect(a.bricks).toHaveLength(36);
    for (const brick of a.bricks) expect(brick.id).toMatch(ID_PATTERN);
    expect(new Set(a.bricks.map((x) => x.id)).size).toBe(36);
  });

  it('bricks are sorted by (step, id)', () => {
    const sorted = [...a.bricks].sort((x, y) => x.step - y.step || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    expect(a.bricks.map((x) => x.id)).toEqual(sorted.map((x) => x.id));
  });

  // Stem is one brick per step: TRD §4.1 grouping (3 per step) contradicts V04 with
  // dependsOn = brick directly below, and V04 wins (validator must pass, AC-5).
  it('assigns steps per the TRD §4.1 algorithm (stem one brick per step)', () => {
    const step = Object.fromEntries(a.bricks.map((x) => [x.id, x.step]));
    expect(step).toMatchObject({
      'base-01': 1, 'stem-01': 2, 'stem-02': 3, 'stem-03': 4,
      'stem-04': 5, 'stem-05': 6, 'stem-06': 7, 'stem-07': 8, 'stem-08': 9,
      'leaf-01': 4, 'leaf-02': 7, 'hub-01': 10, 'petal-L1-01': 11, 'petal-L1-12': 11, 'center-01': 12,
    });
    expect(a.stepCount).toBe(12);
    expect(a.bricks.filter((x) => x.step === 10).map((x) => x.id)).toEqual(['hub-01']);
  });

  it('wires dependsOn per group', () => {
    const dep = Object.fromEntries(a.bricks.map((x) => [x.id, x.dependsOn]));
    expect(dep['base-01']).toEqual([]);
    expect(dep['stem-01']).toEqual(['base-01']);
    expect(dep['stem-05']).toEqual(['stem-04']);
    expect(dep['leaf-01']).toEqual(['stem-02']);
    expect(dep['leaf-02']).toEqual(['stem-05']);
    expect(dep['hub-01']).toEqual(['stem-08']);
    expect(dep['petal-L1-03']).toEqual(['hub-01']);
    expect(dep['center-01']).toEqual(['hub-01']);
  });

  it('has blueprint metadata: schemaVersion 1, bounds containing all bricks, cameraHome framing bounds', () => {
    expect(a.schemaVersion).toBe(1);
    expect(a.flowerId).toBe('aster');
    expect(a.name).toBe('Aster');
    for (const brick of a.bricks) {
      for (const k of ['x', 'y', 'z'] as const) {
        expect(brick.pos[k]).toBeGreaterThanOrEqual(a.bounds.min[k] - EPS);
        expect(brick.pos[k]).toBeLessThanOrEqual(a.bounds.max[k] + EPS);
      }
    }
    const { target, position } = a.cameraHome;
    expect(target.y).toBeCloseTo((a.bounds.min.y + a.bounds.max.y) / 2);
    const dist = Math.hypot(position.x - target.x, position.y - target.y, position.z - target.z);
    const diag = Math.hypot(a.bounds.max.x - a.bounds.min.x, a.bounds.max.y - a.bounds.min.y, a.bounds.max.z - a.bounds.min.z);
    expect(dist).toBeGreaterThan(diag / 2);
  });

  it('explode vectors: structural vertical scaled by graph depth, organic radial outward', () => {
    const byId = Object.fromEntries(a.bricks.map((x) => [x.id, x]));
    expect(byId['base-01']!.explodeDir).toEqual({ x: 0, y: 1, z: 0 });
    expect(byId['base-01']!.explodeDist).toBe(0);
    expect(byId['stem-03']!.explodeDist).toBeCloseTo(0.6 * 3);
    expect(byId['leaf-01']!.explodeDist).toBeCloseTo(1.5);
    expect(byId['petal-L1-01']!.explodeDist).toBeCloseTo(1.5);
    expect(byId['petal-L1-01']!.explodeDir.y).toBe(0);
    expect(byId['petal-L1-01']!.insertDir.y).toBeLessThan(0);
    for (const x of a.bricks) {
      expect(length(x.insertDir)).toBeCloseTo(1);
      expect(length(x.explodeDir)).toBeCloseTo(1);
    }
  });
});

describe('TKT-001 AC-5: validateBlueprint(aster) has no issues', () => {
  it('returns an empty issue list', () => {
    expect(validateBlueprint(buildFlower(aster))).toEqual([]);
  });
});

describe('TKT-001 AC-7: Aster structural bricks satisfy the TRD §2 grid invariant', () => {
  const bp = buildFlower(aster);
  const structural = bp.bricks.filter((x) => PARTS[x.partId].kind === 'structural');

  it('covers base, stem, hub and center', () => {
    expect(structural).toHaveLength(22);
  });

  it.each(structural.map((x) => [x.id, x] as const))('%s is stud/plate aligned with Y-only 90° rotation', (_id, x) => {
    const q = Math.round(x.rot.y / 90);
    const { x: sx, z: sz } = PARTS[x.partId].size;
    const [w, d] = Math.abs(q) % 2 ? [sz, sx] : [sx, sz];
    expect(isInt(x.pos.x - (w - 1) / 2)).toBe(true);
    expect(isInt(x.pos.z - (d - 1) / 2)).toBe(true);
    expect(isInt(x.pos.y / PLATE_H)).toBe(true);
    expect(isInt(x.rot.y / 90)).toBe(true);
    expect(x.rot.x).toBe(0);
    expect(x.rot.z).toBe(0);
  });

  it('without blueprint context (root formula): explodedPos(b,0) = pos and explodedPos(b,1) = pos + explodeDir * explodeDist for every Aster brick', () => {
    for (const x of bp.bricks) {
      expect(explodedPos(x, 0)).toEqual(x.pos);
      const p = explodedPos(x, 1);
      expect(p.x).toBeCloseTo(x.pos.x + x.explodeDir.x * x.explodeDist);
      expect(p.y).toBeCloseTo(x.pos.y + x.explodeDir.y * x.explodeDist);
      expect(p.z).toBeCloseTo(x.pos.z + x.explodeDir.z * x.explodeDist);
    }
  });
});

describe('TKT-001 AC-8: buildFlower(aster) performance (NFR-05)', () => {
  it('median of 20 runs is under 50 ms', () => {
    const times: number[] = [];
    for (let i = 0; i < 20; i++) {
      const t0 = performance.now();
      buildFlower(aster);
      times.push(performance.now() - t0);
    }
    times.sort((x, y) => x - y);
    const median = (times[9]! + times[10]!) / 2;
    expect(median).toBeLessThan(50);
  });
});

describe('TKT-001 AC-4: generator handles other param shapes', () => {
  it('multi-layer heads chain petals to the nearest petal of the previous layer; 1x1 center rings', () => {
    const p: FlowerParams = {
      ...aster,
      leaves: [],
      head: {
        hub: { color: 'red' },
        layers: [
          { count: 3, part: 'petal-1x2', color: 'red', radius: 0.4, tilt: 80, phase: 0, yOffset: 2 },
          { count: 6, part: 'petal-2x3', color: 'red', radius: 0.8, tilt: 45, phase: 10, yOffset: 0 },
        ],
        center: { part: 'round-plate-1x1', color: 'brown', rings: 1 },
      },
    };
    const bp = buildFlower(p);
    const byId = Object.fromEntries(bp.bricks.map((x) => [x.id, x]));
    expect(byId['petal-L2-01']!.dependsOn).toEqual(['hub-01', 'petal-L1-01']);
    expect(byId['petal-L2-01']!.step).toBe(byId['petal-L1-01']!.step + 1);
    expect(byId['petal-L2-01']!.explodeDist).toBeCloseTo(2);
    expect(bp.bricks.filter((x) => x.group === 'center')).toHaveLength(4);
    expect(bp.bricks.at(-1)!.step).toBe(bp.stepCount);
  });

  // TKT-006: the hex "1 + 6k" ring layout put 1x1 plates off the stud grid (V06). Rings are now
  // the integer stud centers within `rings` studs of the head axis: 1 → 4, 2 → 12 (4x4 minus corners), 3 → 32.
  it('TKT-006 AC-1: round-plate-1x1 center rings snap to integer stud centers and pass V06/V07', () => {
    for (const [rings, n] of [[1, 4], [2, 12], [3, 32]] as const) {
      const bp = buildFlower({ ...aster, leaves: [], head: { ...aster.head, center: { part: 'round-plate-1x1', color: 'brown', rings } } });
      const centers = bp.bricks.filter((x) => x.group === 'center');
      expect(centers).toHaveLength(n);
      for (const c of centers) {
        expect(isInt(c.pos.x)).toBe(true);
        expect(isInt(c.pos.z)).toBe(true);
        expect(Math.hypot(c.pos.x - 0.5, c.pos.z - 0.5)).toBeLessThanOrEqual(rings);
      }
      expect(validateBlueprint(bp).filter((i) => i.code === 'V06' || i.code === 'V07')).toEqual([]);
    }
  });

  it('stacks round-plate-2x2 center rings and works without a center', () => {
    const stacked = buildFlower({ ...aster, head: { ...aster.head, center: { part: 'round-plate-2x2', color: 'yellow', rings: 2 } } });
    const centers = stacked.bricks.filter((x) => x.group === 'center');
    expect(centers.map((x) => x.pos.y)).toEqual([centers[0]!.pos.y, centers[0]!.pos.y + PLATE_H].map((y) => expect.closeTo(y)));
    const none = buildFlower({ ...aster, head: { hub: aster.head.hub, layers: aster.head.layers } });
    expect(none.bricks).toHaveLength(24);
  });

  it('uses a round-plate-2x2 base when requested', () => {
    const bp = buildFlower({ ...aster, base: { part: 'round-plate-2x2', color: 'terracotta' } });
    expect(bp.bricks[0]!.partId).toBe('round-plate-2x2');
    expect(validateBlueprint(bp).filter((i) => i.code === 'V06')).toEqual([]);
  });
});
