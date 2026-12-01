import { describe, expect, it } from 'vitest';
import { buildFlower } from '../generator/buildFlower';
import { validateBlueprint } from '../validate';
import { FLOWER_IDS, PRESETS } from './index';

/** Locked per preset (TRD §3.1, tuned in TKT-006): total bricks, steps, bricks per group. */
const LOCK = {
  aster: { bricks: 36, steps: 12, groups: { base: 1, stem: 8, leaf: 2, head: 13, center: 12 } },
  tulip: { bricks: 23, steps: 15, groups: { base: 1, stem: 10, leaf: 2, head: 7, center: 3 } },
  mawar: { bricks: 23, steps: 14, groups: { base: 1, stem: 9, leaf: 2, head: 9, center: 2 } },
  matahari: { bricks: 57, steps: 17, groups: { base: 1, stem: 12, leaf: 3, head: 29, center: 12 } },
} as const;

const groups = (id: keyof typeof LOCK) => {
  const out: Record<string, number> = {};
  for (const b of buildFlower(PRESETS[id]).bricks) out[b.group] = (out[b.group] ?? 0) + 1;
  return out;
};

describe('TKT-006 AC-1: presets tulip, mawar, matahari', () => {
  it('all four presets are registered in gallery order', () => {
    expect(FLOWER_IDS).toEqual(['aster', 'tulip', 'mawar', 'matahari']);
    for (const id of FLOWER_IDS) expect(PRESETS[id].id).toBe(id);
    expect(FLOWER_IDS.map((id) => PRESETS[id].name)).toEqual(['Aster', 'Tulip', 'Mawar', 'Matahari']);
  });

  it.each(FLOWER_IDS)('%s passes the validator (V01–V09) with no issues', (id) => {
    expect(validateBlueprint(buildFlower(PRESETS[id]))).toEqual([]);
  });

  it.each(FLOWER_IDS)('%s brick and step counts are locked', (id) => {
    const bp = buildFlower(PRESETS[id]);
    expect(bp.bricks).toHaveLength(LOCK[id].bricks);
    expect(bp.stepCount).toBe(LOCK[id].steps);
    expect(groups(id)).toEqual(LOCK[id].groups);
  });

  it('snapshot: counts and fingerprints are deterministic', () => {
    const summary = Object.fromEntries(FLOWER_IDS.map((id) => {
      const bp = buildFlower(PRESETS[id]);
      return [id, `${bp.bricks.length} bricks · ${bp.stepCount} steps · ${bp.fingerprint}`];
    }));
    expect(summary).toMatchInlineSnapshot(`
      {
        "aster": "36 bricks · 12 steps · 8cc18d37",
        "matahari": "57 bricks · 17 steps · ef506afa",
        "mawar": "23 bricks · 14 steps · 0f6d72b1",
        "tulip": "23 bricks · 15 steps · c67c8a21",
      }
    `);
  });

  it('every preset stays far below the NFR-02 budget of 400 bricks', () => {
    for (const id of FLOWER_IDS) expect(buildFlower(PRESETS[id]).bricks.length).toBeLessThan(100);
  });

  it('tulip and mawar use cupped petals around a stacked center; matahari has a 12-plate disc and two petal rings', () => {
    const parts = (id: keyof typeof LOCK) => new Set(buildFlower(PRESETS[id]).bricks.filter((b) => b.id.startsWith('petal-')).map((b) => b.partId));
    expect([...parts('tulip')]).toEqual(['petal-cup-2x2']);
    expect([...parts('mawar')]).toEqual(['petal-cup-2x2']);
    const sun = buildFlower(PRESETS.matahari);
    expect(sun.bricks.filter((b) => b.group === 'center').every((b) => b.partId === 'round-plate-1x1' && b.color === 'brown')).toBe(true);
    expect(new Set(sun.bricks.filter((b) => b.id.startsWith('petal-')).map((b) => b.color))).toEqual(new Set(['yellow', 'orange']));
  });
});
