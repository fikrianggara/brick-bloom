import { beforeEach, describe, expect, it } from 'vitest';
import { topoOrder } from '../domain/graph';
import { useBloom } from './store';

const S = () => useBloom.getState();

beforeEach(() => S().selectFlower('aster'));

describe('TKT-005 AC-8: resume offer in the store (FR-02)', () => {
  it('resume() applies the offered progress in BUILD with an empty history', () => {
    const ids = topoOrder(S().blueprint!).slice(0, 5);
    S().offerResume({ placedIds: ids, explode: 0.3 });
    expect(S().resumeOffer).toEqual({ placedIds: ids, explode: 0.3 });
    S().resume();
    expect([...S().placed]).toEqual(ids);
    expect(S().explode).toBe(0.3);
    expect(S().mode).toBe('BUILD');
    expect(S().history).toEqual([]);
    expect(S().resumeOffer).toBeNull();
  });

  it('dismissResume() keeps the complete flower in VIEW', () => {
    S().offerResume({ placedIds: topoOrder(S().blueprint!).slice(0, 5), explode: 0 });
    S().dismissResume();
    expect(S().resumeOffer).toBeNull();
    expect(S().placed.size).toBe(25);
    expect(S().mode).toBe('VIEW');
  });

  it('resume() refuses a non-closed set', () => {
    S().offerResume({ placedIds: ['petal-L1-01'], explode: 0 });
    S().resume();
    expect(S().placed.size).toBe(25);
    expect(S().resumeOffer).toBeNull();
  });

  it('selectFlower clears a pending offer', () => {
    S().offerResume({ placedIds: [], explode: 0 });
    S().selectFlower('aster');
    expect(S().resumeOffer).toBeNull();
  });
});

describe('TKT-005 AC-6: toast slot', () => {
  it('showToast sets text with a fresh seq; dismissToast clears', () => {
    S().showToast('a');
    const first = S().toast!;
    S().showToast('a');
    expect(S().toast!.seq).toBeGreaterThan(first.seq);
    S().dismissToast();
    expect(S().toast).toBeNull();
  });
});

describe('TKT-005 AC-7: settings in the store', () => {
  it('default reducedMotion is null (follow the OS); setSettings patches', () => {
    expect(S().settings.reducedMotion).toBeNull();
    S().setSettings({ muted: true });
    expect(S().settings).toEqual({ muted: true, reducedMotion: null });
    S().setSettings({ muted: false });
  });
});
