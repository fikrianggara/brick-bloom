import { beforeEach, describe, expect, it } from 'vitest';
import { useBloom } from './store';

beforeEach(() => {
  useBloom.getState().selectFlower('aster');
  useBloom.getState().setExplode(0);
});

describe('TKT-002 AC-3: store selectFlower', () => {
  it('builds + validates Aster and marks all 36 bricks placed in VIEW', () => {
    const s = useBloom.getState();
    expect(s.flowerId).toBe('aster');
    expect(s.blueprint?.bricks).toHaveLength(36);
    expect(s.placed.size).toBe(36);
    expect(s.mode).toBe('VIEW');
  });

  it('throws for a flower without a preset', () => {
    expect(() => useBloom.getState().selectFlower('lily' as never)).toThrow();
  });
});

describe('TKT-002 AC-4: explode state', () => {
  it('setExplode accepts 0..1 and clamps outside values', () => {
    const s = useBloom.getState();
    s.setExplode(0.25);
    expect(useBloom.getState().explode).toBe(0.25);
    s.setExplode(2);
    expect(useBloom.getState().explode).toBe(1);
    s.setExplode(-1);
    expect(useBloom.getState().explode).toBe(0);
  });

  it('toggleExplode flips 0 <-> 1 (partial values go to the nearer end’s opposite)', () => {
    const s = useBloom.getState();
    s.toggleExplode();
    expect(useBloom.getState().explode).toBe(1);
    s.toggleExplode();
    expect(useBloom.getState().explode).toBe(0);
    s.setExplode(0.7);
    s.toggleExplode();
    expect(useBloom.getState().explode).toBe(0);
  });
});

describe('TKT-002 AC-5: camera reset request', () => {
  it('resetCamera bumps cameraResetNonce', () => {
    const before = useBloom.getState().cameraResetNonce;
    useBloom.getState().resetCamera();
    expect(useBloom.getState().cameraResetNonce).toBe(before + 1);
  });
});
