// @vitest-environment jsdom
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { act } from 'react';
import { PerspectiveCamera, type Mesh, type MeshStandardMaterial, type Object3D } from 'three';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { explodedPos } from '../domain/explode';
import { ghostSpec, resetDrag, setViewProvider, slotScreen, startDrag } from '../interaction/dragController';
import { useBloom } from '../state/store';
import { applyView, computeCameraHome } from './camera';
import { Ghost, GHOST_OPACITY } from './Ghost';

const S = () => useBloom.getState();
const rect = { left: 0, top: 0, width: 800, height: 600 };
const camera = new PerspectiveCamera(45, 800 / 600, 0.1, 500);
const find = (root: Object3D, name: string) => root.getObjectByName(name);

const pointer = (type: string, x: number, y: number) =>
  window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y }));

beforeEach(() => {
  S().selectFlower('aster');
  useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [], drag: null, lastDrop: null });
  applyView(camera, computeCameraHome(S().blueprint!, 800 / 600));
});
afterEach(() => resetDrag());

describe('TKT-004 AC-4: ghost follows the drag and gets the accent outline when snapped', () => {
  it('hidden without a drag; translucent part mesh at the slot with outline when snapped; gone after the drop', async () => {
    const r = await ReactThreeTestRenderer.create(<Ghost />);
    setViewProvider(() => ({ camera, rect }));
    expect(find(r.scene.instance, 'ghost')).toBeUndefined();

    await act(async () => { startDrag('plate-4x4', 'terracotta', 400, 590); });
    expect(ghostSpec()).not.toBeNull();
    const s = slotScreen('base-01')!;
    pointer('pointermove', s.x + 3, s.y + 3);
    await r.advanceFrames(1, 0.016);
    const ghost = find(r.scene.instance, 'ghost')!;
    expect(ghost.visible).toBe(true);
    expect(ghost.userData.snapped).toBe(true);
    const p = explodedPos(S().blueprint!.bricks[0]!, 0, S().blueprint!.bricks);
    expect(ghost.position.toArray()).toEqual([p.x, p.y, p.z]);
    expect(find(ghost, 'ghost-outline')!.visible).toBe(true);
    const mat = (ghost.children[0] as Mesh).material as MeshStandardMaterial;
    expect(mat.transparent).toBe(true);
    expect(mat.opacity).toBeCloseTo(GHOST_OPACITY);

    pointer('pointermove', 20, 20);
    await r.advanceFrames(1, 0.016);
    expect(find(ghost, 'ghost-outline')!.visible).toBe(false);
    expect(ghost.userData.snapped).toBe(false);

    pointer('pointermove', s.x, s.y);
    await act(async () => { pointer('pointerup', s.x, s.y); });
    expect(S().placed.has('base-01')).toBe(true);
    expect(find(r.scene.instance, 'ghost')).toBeUndefined();
    await r.unmount();
  });
});
