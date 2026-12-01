import { describe, expect, it } from 'vitest';
import { buildFlower } from '../domain/generator/buildFlower';
import { aster } from '../domain/presets/aster';
import { tooltipText } from './tooltip';

const bp = buildFlower(aster);
const byId = (id: string) => bp.bricks.find((b) => b.id === id)!;

describe('TKT-002 AC-6: hover tooltip text', () => {
  it('contains part label, color label and "Langkah n"', () => {
    const petal = byId('petal-L1-01');
    const text = tooltipText(petal);
    expect(text).toContain('Kelopak 1×2');
    expect(text).toContain('Putih');
    expect(text).toContain(`Langkah ${petal.step}`);
  });

  it('formats the base plate', () => {
    expect(tooltipText(bp.bricks[0]!)).toBe('Plate 4×4 · Terakota · Langkah 1');
  });
});
