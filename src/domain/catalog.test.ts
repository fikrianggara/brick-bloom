import { describe, expect, it } from 'vitest';
import { COLORS, COLOR_IDS } from './colors';
import { PARTS, PART_IDS } from './parts';

describe('TKT-001 AC-3: part catalog and color palette', () => {
  it('has exactly the 16 parts from DBD §3.1', () => {
    expect([...PART_IDS].sort()).toEqual(
      [
        'plate-1x1', 'plate-1x2', 'plate-2x2', 'plate-4x4',
        'brick-1x1', 'brick-2x2',
        'round-plate-1x1', 'round-plate-2x2', 'round-brick-1x1', 'round-brick-2x2',
        'hub-2x2', 'leaf-2x3', 'leaf-1x4', 'petal-1x2', 'petal-2x3', 'petal-cup-2x2',
      ].sort(),
    );
    expect(Object.keys(PARTS)).toHaveLength(16);
  });

  it('structural => grid and organic => free; ids match keys; sizes positive; labels 1..40 chars', () => {
    for (const [key, def] of Object.entries(PARTS)) {
      expect(def.id).toBe(key);
      expect(def.placement).toBe(def.kind === 'structural' ? 'grid' : 'free');
      expect(def.size.x).toBeGreaterThan(0);
      expect(def.size.y).toBeGreaterThan(0);
      expect(def.size.z).toBeGreaterThan(0);
      expect(def.label.length).toBeGreaterThanOrEqual(1);
      expect(def.label.length).toBeLessThanOrEqual(40);
    }
    expect(PARTS['leaf-1x4'].kind).toBe('organic');
    expect(PARTS['petal-cup-2x2'].kind).toBe('organic');
    expect(PARTS['hub-2x2'].kind).toBe('structural');
  });

  it('has exactly the 11 colors with hex values from DBD §3.2', () => {
    expect(COLOR_IDS).toHaveLength(11);
    const hex = Object.fromEntries(Object.values(COLORS).map((c) => [c.id, c.hex]));
    expect(hex).toEqual({
      white: '#F4F4F0',
      yellow: '#F5C518',
      orange: '#F08A24',
      red: '#C8202F',
      pink: '#F2A7C3',
      magenta: '#C2185B',
      lavender: '#B39DDB',
      'leaf-green': '#5BAA3A',
      'dark-green': '#2E6B30',
      brown: '#6D4C35',
      terracotta: '#B5563A',
    });
    expect(COLORS.terracotta.label).toBe('Terakota');
    expect(COLORS['leaf-green'].label).toBe('Hijau daun');
  });
});
