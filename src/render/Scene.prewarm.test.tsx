// @vitest-environment jsdom
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useBloom } from '../state/store';
import { Scene } from './Scene';

const prewarm = vi.hoisted(() => vi.fn(() => Promise.resolve(true)));
vi.mock('./prewarm', () => ({ prewarm }));
vi.mock('@react-three/drei', async (orig) => ({
  ...(await orig<typeof import('@react-three/drei')>()),
  Environment: () => null,
  ContactShadows: () => null,
}));

describe('TKT-006 polish c: the scene prewarms each loaded flower', () => {
  it('calls prewarm with the blueprint, the camera and the live scene; again when the flower changes', async () => {
    useBloom.getState().selectFlower('aster');
    const r = await ReactThreeTestRenderer.create(<Scene />);
    expect(prewarm).toHaveBeenCalledTimes(1);
    const [, bp, , live] = prewarm.mock.calls[0] as unknown as [unknown, { flowerId: string }, unknown, { isScene: boolean }];
    expect(bp.flowerId).toBe('aster');
    expect(live.isScene).toBe(true);
    await act(async () => useBloom.getState().selectFlower('matahari'));
    expect(prewarm).toHaveBeenCalledTimes(2);
    await r.unmount();
  });
});
