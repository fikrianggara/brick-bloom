import ReactThreeTestRenderer from '@react-three/test-renderer';
import { act } from 'react';
import { Mesh, type MeshBasicMaterial, type MeshStandardMaterial, type Object3D } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDirector, startDirector, type TimelineFactory } from '../animation/director';
import { explodedPos } from '../domain/explode';
import { useBloom } from '../state/store';
import { BrickMesh } from './BrickMesh';
import { Scene } from './Scene';

// Environment map and contact shadows need a real GPU (render targets); the test renderer's GL is a mock.
vi.mock('@react-three/drei', async (orig) => ({
  ...(await orig<typeof import('@react-three/drei')>()),
  Environment: () => null,
  ContactShadows: () => null,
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
  it('full Aster renders 36 brick meshes with shared geometry/material', async () => {
    const r = await ReactThreeTestRenderer.create(<Scene />);
    const meshes = brickMeshes(r.scene.instance);
    expect(meshes).toHaveLength(36);
    expect(new Set(meshes.map((m) => m.userData.brickId)).size).toBe(36);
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

function slotMeshes(root: Object3D): Mesh[] {
  const out: Mesh[] = [];
  root.traverse((o) => { if (o instanceof Mesh && o.userData.slotId) out.push(o); });
  return out;
}

function partialBuild(n: number) {
  useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [], hintId: null });
  for (let i = 0; i < n; i++) useBloom.getState().placeNext();
}

describe('TKT-003 AC-10: slot markers only for the active step in BUILD', () => {
  it('BUILD: one transparent marker per unplaced brick of the active step (opacity 0.15)', async () => {
    partialBuild(12); // hub placed → active step 11 = 12 petals
    const r = await ReactThreeTestRenderer.create(<Scene />);
    const slots = slotMeshes(r.scene.instance);
    expect(slots.map((m) => m.userData.slotId).sort()).toEqual(
      useBloom.getState().blueprint!.bricks.filter((b) => b.step === 11).map((b) => b.id).sort(),
    );
    const mat = slots[0]!.material as MeshBasicMaterial;
    expect(mat.transparent).toBe(true);
    expect(mat.opacity).toBeCloseTo(0.15);
    expect(brickMeshes(r.scene.instance)).toHaveLength(12);
    await r.unmount();
  });

  it('step with mixed bricks: only its unplaced bricks get markers', async () => {
    partialBuild(4); // leaf-01 placed, stem-03 left in step 4
    const r = await ReactThreeTestRenderer.create(<Scene />);
    expect(slotMeshes(r.scene.instance).map((m) => m.userData.slotId)).toEqual(['stem-03']);
    await r.unmount();
  });

  it('no markers in VIEW or when the flower is complete', async () => {
    partialBuild(3);
    useBloom.getState().setMode('VIEW');
    let r = await ReactThreeTestRenderer.create(<Scene />);
    expect(slotMeshes(r.scene.instance)).toHaveLength(0);
    await r.unmount();
    useBloom.getState().selectFlower('aster');
    useBloom.getState().setMode('BUILD');
    r = await ReactThreeTestRenderer.create(<Scene />);
    expect(slotMeshes(r.scene.instance)).toHaveLength(0);
    await r.unmount();
  });

  it('H: the hinted marker is flagged and pulses', async () => {
    partialBuild(12);
    useBloom.setState({ hintId: 'petal-L1-01' });
    const r = await ReactThreeTestRenderer.create(<Scene />);
    const slots = slotMeshes(r.scene.instance);
    const hinted = slots.filter((m) => m.userData.hint);
    expect(hinted.map((m) => m.userData.slotId)).toEqual(['petal-L1-01']);
    const mat = hinted[0]!.material as MeshBasicMaterial;
    await r.advanceFrames(3, 0.1);
    expect(mat.opacity).toBeGreaterThan(0.15);
    expect(slots.find((m) => !m.userData.hint)!.material).not.toBe(mat);
    await r.unmount();
  });
});

describe('TKT-003 AC-6: meshes follow the director while animating, explodedPos otherwise', () => {
  const stops: Array<() => void> = [];
  afterEach(() => { stops.splice(0).forEach((s) => s()); });

  const fakeTimeline: TimelineFactory = () => {
    const api = { to: () => api, progress: () => api, isActive: () => true, time: () => 0, kill: () => {} };
    return api;
  };

  it('placing brick uses the animated transform; removing brick stays rendered until done', async () => {
    partialBuild(1);
    stops.push(startDirector({ timeline: fakeTimeline, reducedMotion: () => false }));
    const r = await ReactThreeTestRenderer.create(<Scene />);
    await act(async () => { useBloom.getState().placeNext(); });
    await r.advanceFrames(1, 0.016);
    const a = getDirector()!.get('stem-01')!;
    const stem = brickMeshes(r.scene.instance).find((m) => m.userData.brickId === 'stem-01')!;
    expect(stem.position.y).toBeCloseTo(a.y);
    expect((stem.material as MeshStandardMaterial).opacity).toBe(0);
    const base = brickMeshes(r.scene.instance).find((m) => m.userData.brickId === 'base-01')!;
    const bp = useBloom.getState().blueprint!;
    expect(base.position.y).toBeCloseTo(explodedPos(bp.bricks[0]!, 0, bp.bricks).y);

    await act(async () => { useBloom.getState().undo(); });
    expect(useBloom.getState().placed.has('stem-01')).toBe(false);
    expect(brickMeshes(r.scene.instance).map((m) => m.userData.brickId)).toContain('stem-01');
    await r.unmount();
  });
});

describe('TKT-005 AC-1: DISASSEMBLE hover outline and click', () => {
  const outlined = (root: Object3D) => {
    const out: string[] = [];
    root.traverse((o) => { if (o.userData.outline) out.push(String(o.parent?.userData.brickId)); });
    return out;
  };

  it('hovered removable brick gets the warn outline only in DISASSEMBLE; a supporting brick none', async () => {
    useBloom.getState().setMode('DISASSEMBLE');
    let r = await ReactThreeTestRenderer.create(<Scene hoverId="petal-L1-01" />);
    expect(outlined(r.scene.instance)).toEqual(['petal-L1-01']);
    await r.unmount();
    r = await ReactThreeTestRenderer.create(<Scene hoverId="hub-01" />);
    expect(outlined(r.scene.instance)).toEqual([]);
    await r.unmount();
    useBloom.getState().setMode('VIEW');
    r = await ReactThreeTestRenderer.create(<Scene hoverId="petal-L1-01" />);
    expect(outlined(r.scene.instance)).toEqual([]);
    await r.unmount();
  });

  it('click removes a removable brick, ignores a supporting one and orbit drags', async () => {
    useBloom.getState().setMode('DISASSEMBLE');
    const r = await ReactThreeTestRenderer.create(<Scene />);
    const byName = (id: string) => r.scene.find((n) => n.props.name === id);
    await r.fireEvent(byName('hub-01'), 'onClick', { delta: 0, stopPropagation: () => {} });
    expect(useBloom.getState().placed.has('hub-01')).toBe(true);
    await r.fireEvent(byName('petal-L1-02'), 'onClick', { delta: 20, stopPropagation: () => {} });
    expect(useBloom.getState().placed.has('petal-L1-02')).toBe(true);
    await r.fireEvent(byName('petal-L1-02'), 'onClick', { delta: 0, stopPropagation: () => {} });
    expect(useBloom.getState().placed.has('petal-L1-02')).toBe(false);
    await r.unmount();
  });
});
