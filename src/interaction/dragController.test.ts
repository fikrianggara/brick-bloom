// @vitest-environment jsdom
import { PerspectiveCamera, Vector3 } from 'three';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { explodedPos } from '../domain/explode';
import { applyView, computeCameraHome } from '../render/camera';
import { useBloom } from '../state/store';
import { CANCEL_MS, ghostFrame, ghostSpec, resetDrag, setViewProvider, slotScreen, startDrag } from './dragController';

const S = () => useBloom.getState();
const W = 800;
const H = 600;
const rect = { left: 0, top: 0, width: W, height: H };
let camera: PerspectiveCamera;

const pointer = (type: string, x: number, y: number) =>
  window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y }));

beforeEach(() => {
  S().selectFlower('aster');
  useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [], drag: null, lastDrop: null });
  camera = new PerspectiveCamera(45, W / H, 0.1, 500);
  applyView(camera, computeCameraHome(S().blueprint!, W / H));
  camera.updateProjectionMatrix();
  setViewProvider(() => ({ camera, rect }));
});
afterEach(() => {
  resetDrag();
  setViewProvider(null);
});

describe('TKT-004 AC-8: slotScreen projects a slot to client coordinates', () => {
  it('matches Vector3.project of the slot position mapped to the canvas rect', () => {
    const b = S().blueprint!.bricks.find((x) => x.id === 'base-01')!;
    const p = explodedPos(b, 0, S().blueprint!.bricks);
    const ndc = new Vector3(p.x, p.y, p.z).project(camera);
    const s = slotScreen('base-01')!;
    expect(s.x).toBeCloseTo((ndc.x + 1) / 2 * W);
    expect(s.y).toBeCloseTo((1 - ndc.y) / 2 * H);
  });

  it('honours the canvas offset; null without a view or for an unknown id', () => {
    setViewProvider(() => ({ camera, rect: { ...rect, left: 180, top: 50 } }));
    const s = slotScreen('base-01')!;
    setViewProvider(() => ({ camera, rect }));
    const s0 = slotScreen('base-01')!;
    expect(s.x - s0.x).toBeCloseTo(180);
    expect(s.y - s0.y).toBeCloseTo(50);
    expect(slotScreen('nope')).toBeNull();
    setViewProvider(null);
    expect(slotScreen('base-01')).toBeNull();
  });
});

describe('TKT-004 AC-4: dragController — drop on the slot places it, drop elsewhere does not', () => {
  it('pointer moves onto slotScreen snap the ghost; pointerup places as one command', () => {
    expect(startDrag('plate-4x4', 'terracotta', 400, 590)).toBe(true);
    expect(ghostSpec()).toEqual({ partId: 'plate-4x4', color: 'terracotta' });
    const s = slotScreen('base-01')!;
    pointer('pointermove', s.x + 5, s.y - 5);
    expect(S().drag!.snappedId).toBe('base-01');
    const g = ghostFrame(0)!;
    expect(g.snapped).toBe(true);
    expect(g.pos).toEqual(explodedPos(S().blueprint!.bricks[0]!, 0, S().blueprint!.bricks));
    pointer('pointerup', s.x + 5, s.y - 5);
    expect([...S().placed]).toEqual(['base-01']);
    expect(S().history).toHaveLength(1);
    expect(S().lastDrop!.id).toBe('base-01');
    expect(ghostSpec()).toBeNull();
  });

  it('drop far from every slot: no state change, the ghost animates back for 200 ms then disappears', () => {
    startDrag('plate-4x4', 'terracotta', 400, 590);
    pointer('pointermove', 30, 30);
    expect(S().drag!.snappedId).toBeNull();
    const placed = S().placed;
    const history = S().history;
    pointer('pointerup', 30, 30);
    expect(S().placed).toBe(placed);
    expect(S().history).toBe(history);
    expect(S().drag).toBeNull();
    expect(CANCEL_MS).toBe(200);
    const t0 = ghostFrame(1000)!;
    expect(t0.opacity).toBeGreaterThan(0);
    const mid = ghostFrame(1100)!;
    expect(mid.opacity).toBeLessThan(t0.opacity);
    expect(ghostFrame(1000 + CANCEL_MS)).toBeNull();
    expect(ghostSpec()).toBeNull();
  });

  it('a tray item without candidates does not start a drag', () => {
    expect(startDrag('petal-1x2', 'white', 0, 0)).toBe(false);
    expect(ghostSpec()).toBeNull();
    expect(S().drag).toBeNull();
  });
});

describe('TKT-004 AC-5: Esc while dragging cancels (via the store)', () => {
  it('cancelDrag from outside ends the drag; the following pointerup places nothing', () => {
    startDrag('plate-4x4', 'terracotta', 400, 590);
    const s = slotScreen('base-01')!;
    pointer('pointermove', s.x, s.y);
    S().cancelDrag();
    pointer('pointerup', s.x, s.y);
    expect(S().placed.size).toBe(0);
    expect(S().drag).toBeNull();
  });
});

describe('TKT-004 AC-9: unsnapped ghost lies on the cursor ray at the nearest candidate height', () => {
  it('ghost y = slot height, and it projects back under the cursor', () => {
    startDrag('plate-4x4', 'terracotta', 400, 590);
    const s = slotScreen('base-01')!;
    pointer('pointermove', s.x + 150, s.y + 20);
    expect(S().drag!.snappedId).toBeNull();
    const g = ghostFrame(0)!;
    expect(g.snapped).toBe(false);
    expect(g.pos!.y).toBeCloseTo(0);
    const back = new Vector3(g.pos!.x, g.pos!.y, g.pos!.z).project(camera);
    expect((back.x + 1) / 2 * W).toBeCloseTo(s.x + 150, 3);
    expect((1 - back.y) / 2 * H).toBeCloseTo(s.y + 20, 3);
  });

  it('ghost is hidden while the cursor is outside the canvas (e.g. still over the tray)', () => {
    startDrag('plate-4x4', 'terracotta', 400, 590);
    pointer('pointermove', 400, 700);
    expect(ghostFrame(0)!.pos).toBeNull();
  });
});
