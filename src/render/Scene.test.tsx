import ReactThreeTestRenderer from '@react-three/test-renderer';
import { Mesh, type Object3D } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { explodedPos } from '../domain/explode';
import { useBloom } from '../state/store';
import { BrickMesh } from './BrickMesh';
import { Scene } from './Scene';

// The environment map needs a real GPU (CubeCamera render targets); the test renderer's GL is a mock.
vi.mock('@react-three/drei', async (orig) => ({
  ...(await orig<typeof import('@react-three/drei')>()),
  Environment: () => null,
}));

function brickMeshes(root: Object3D): Mesh[] {
  const out: Mesh[] = [];
  root.traverse((o) => { if (o instanceof Mesh && o.userData.brickId) out.push(o); });
  return out;
}

beforeEach(() => {
  useBloom.getState().selectFlower('aster');
});

describe('TKT-002 AC-3: one mesh per placed brick', () => {
  it('full Aster renders 25 brick meshes with shared geometry/material', async () => {
    const r = await ReactThreeTestRenderer.create(<Scene />);
    const meshes = brickMeshes(r.scene.instance);
    expect(meshes).toHaveLength(25);
    expect(new Set(meshes.map((m) => m.userData.brickId)).size).toBe(25);
    const petals = meshes.filter((m) => String(m.userData.brickId).startsWith('petal-'));
    expect(new Set(petals.map((m) => m.geometry)).size).toBe(1);
    expect(new Set(petals.map((m) => m.material)).size).toBe(1);
    await r.unmount();
  });

  it('only placed bricks are rendered', async () => {
    const bp = useBloom.getState().blueprint!;
    useBloom.setState({ placed: new Set(bp.bricks.slice(0, 3).map((b) => b.id)) });
    const r = await ReactThreeTestRenderer.create(<Scene />);
    expect(brickMeshes(r.scene.instance)).toHaveLength(3);
    await r.unmount();
  });
});

describe('TKT-002 AC-4: mesh position = explodedPos(brick, explode, blueprint bricks)', () => {
  it.each([0, 0.5, 1])('explode %f', async (f) => {
    useBloom.getState().setExplode(f);
    const bp = useBloom.getState().blueprint!;
    const r = await ReactThreeTestRenderer.create(<Scene />);
    for (const m of brickMeshes(r.scene.instance)) {
      const b = bp.bricks.find((x) => x.id === m.userData.brickId)!;
      const p = explodedPos(b, f, bp.bricks);
      expect(m.position.x).toBeCloseTo(p.x);
      expect(m.position.y).toBeCloseTo(p.y);
      expect(m.position.z).toBeCloseTo(p.z);
    }
    await r.unmount();
  });

  it('rotation uses Euler YXZ from degrees', async () => {
    const leaf = useBloom.getState().blueprint!.bricks.find((b) => b.group === 'leaf')!;
    const r = await ReactThreeTestRenderer.create(<BrickMesh brick={leaf} explode={0} />);
    const m = brickMeshes(r.scene.instance)[0]!;
    expect(m.rotation.order).toBe('YXZ');
    expect(m.rotation.x).toBeCloseTo((leaf.rot.x * Math.PI) / 180);
    expect(m.rotation.y).toBeCloseTo((leaf.rot.y * Math.PI) / 180);
    await r.unmount();
  });
});
