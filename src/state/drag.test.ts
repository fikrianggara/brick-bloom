import { beforeEach, describe, expect, it } from 'vitest';
import { dragCandidates, orbitEnabled, trayItems } from './selectors';
import { useBloom } from './store';

const S = () => useBloom.getState();
const bp = () => S().blueprint!;
const STEPS_1_TO_10 = ['base-01', 'stem-01', 'stem-02', 'leaf-01', 'stem-03', 'stem-04', 'stem-05', 'leaf-02', 'stem-06', 'stem-07', 'stem-08', 'hub-01'];

function build(placed: string[] = []) {
  S().selectFlower('aster');
  useBloom.setState({ placed: new Set(placed), mode: 'BUILD', history: [], future: [], drag: null, lastDrop: null });
}

beforeEach(() => build());

describe('TKT-004 AC-3: beginDrag fills candidates = unplaced active-step bricks of the same part + color', () => {
  it('step 1: the base plate has exactly one candidate', () => {
    S().beginDrag('plate-4x4', 'terracotta');
    expect(S().drag).toEqual({ partId: 'plate-4x4', color: 'terracotta', candidateIds: ['base-01'], snappedId: null });
  });

  it('petal step: all 12 unplaced petals; placed ones drop out', () => {
    build([...STEPS_1_TO_10, 'petal-L1-01', 'petal-L1-05']);
    S().beginDrag('petal-1x2', 'white');
    expect(S().drag!.candidateIds).toHaveLength(10);
    expect(S().drag!.candidateIds).not.toContain('petal-L1-01');
    expect(S().drag!.candidateIds).not.toContain('petal-L1-05');
  });

  it('only bricks whose dependencies are placed (step 4: leaf + stem, both on stem-02)', () => {
    build(['base-01', 'stem-01', 'stem-02']);
    expect(dragCandidates(bp(), S().placed, 'leaf-1x4', 'dark-green')).toEqual(['leaf-01']);
    expect(dragCandidates(bp(), S().placed, 'round-brick-1x1', 'dark-green')).toEqual(['stem-03']);
  });

  it('a part that is not needed in the active step does not start a drag', () => {
    S().beginDrag('petal-1x2', 'white');
    expect(S().drag).toBeNull();
    S().beginDrag('plate-4x4', 'yellow'); // right part, wrong color
    expect(S().drag).toBeNull();
  });

  it('no drag outside BUILD or when the flower is complete', () => {
    useBloom.setState({ mode: 'VIEW' });
    S().beginDrag('plate-4x4', 'terracotta');
    expect(S().drag).toBeNull();
    build(bp().bricks.map((b) => b.id));
    S().beginDrag('plate-4x4', 'terracotta');
    expect(S().drag).toBeNull();
  });

  it('tray items: every (part, color) of the flower with the remaining count in the active step', () => {
    build(['base-01', 'stem-01', 'stem-02']);
    const items = trayItems(bp(), S().placed);
    expect(items.map((i) => `${i.partId}/${i.color}`)).toEqual([
      'plate-4x4/terracotta', 'round-brick-1x1/dark-green', 'leaf-1x4/dark-green',
      'hub-2x2/yellow', 'petal-1x2/white', 'round-plate-1x1/yellow',
    ]);
    const active = items.filter((i) => i.remaining > 0).map((i) => [i.partId, i.remaining, i.enabled]);
    expect(active).toEqual([['round-brick-1x1', 1, true], ['leaf-1x4', 1, true]]);
    expect(items.find((i) => i.partId === 'petal-1x2')).toMatchObject({ remaining: 0, later: 12, enabled: false });
    // TKT-006 polish a: `later` = unplaced bricks of this part + color in later steps
    expect(items.find((i) => i.partId === 'plate-4x4')).toMatchObject({ remaining: 0, later: 0 });
    expect(items.find((i) => i.partId === 'round-brick-1x1')).toMatchObject({ remaining: 1, later: 5 });
  });
});

describe('TKT-004 AC-4: drop on a snapped slot places it as one command; drop elsewhere changes nothing', () => {
  it('updateSnap accepts only candidate ids (or null)', () => {
    build(STEPS_1_TO_10);
    S().beginDrag('petal-1x2', 'white');
    S().updateSnap('petal-L1-03');
    expect(S().drag!.snappedId).toBe('petal-L1-03');
    S().updateSnap('center-01');
    expect(S().drag!.snappedId).toBe('petal-L1-03');
    S().updateSnap(null);
    expect(S().drag!.snappedId).toBeNull();
  });

  it('updateSnap with the same id keeps the state object (no re-render churn)', () => {
    S().beginDrag('plate-4x4', 'terracotta');
    S().updateSnap('base-01');
    const before = S();
    S().updateSnap('base-01');
    expect(S()).toBe(before);
  });

  it('endDrag while snapped ⇒ place([id]) recorded as exactly one command, drag cleared, drop origin recorded', () => {
    S().beginDrag('plate-4x4', 'terracotta');
    S().updateSnap('base-01');
    S().endDrag({ x: 1, y: 2, z: 3 });
    expect([...S().placed]).toEqual(['base-01']);
    expect(S().history).toEqual([{ type: 'place', ids: ['base-01'] }]);
    expect(S().drag).toBeNull();
    expect(S().lastDrop).toEqual({ id: 'base-01', from: { x: 1, y: 2, z: 3 } });
    S().undo();
    expect(S().placed.size).toBe(0);
  });

  it('endDrag without a snapped slot ⇒ placed/history untouched, drag cleared', () => {
    S().beginDrag('plate-4x4', 'terracotta');
    const { placed, history, future } = S();
    S().endDrag({ x: 0, y: 0, z: 0 });
    expect(S().placed).toBe(placed);
    expect(S().history).toBe(history);
    expect(S().future).toBe(future);
    expect(S().drag).toBeNull();
    expect(S().lastDrop).toBeNull();
  });

  it('endDrag on a slot that got placed meanwhile (e.g. by Space) is a no-op', () => {
    S().beginDrag('plate-4x4', 'terracotta');
    S().updateSnap('base-01');
    S().placeNext();
    const history = S().history;
    S().endDrag({ x: 0, y: 0, z: 0 });
    expect(S().history).toBe(history);
    expect(S().drag).toBeNull();
  });
});

describe('TKT-004 AC-5: Esc cancels the drag; orbit disabled while dragging', () => {
  it('cancelDrag clears the drag without touching placed', () => {
    S().beginDrag('plate-4x4', 'terracotta');
    S().updateSnap('base-01');
    const placed = S().placed;
    S().cancelDrag();
    expect(S().drag).toBeNull();
    expect(S().placed).toBe(placed);
  });

  it('orbitEnabled is false exactly while a drag is active', () => {
    expect(orbitEnabled(S())).toBe(true);
    S().beginDrag('plate-4x4', 'terracotta');
    expect(orbitEnabled(S())).toBe(false);
    S().cancelDrag();
    expect(orbitEnabled(S())).toBe(true);
  });

  it('switching mode or flower ends the drag', () => {
    S().beginDrag('plate-4x4', 'terracotta');
    S().setMode('VIEW');
    expect(S().drag).toBeNull();
    build();
    S().beginDrag('plate-4x4', 'terracotta');
    S().selectFlower('aster');
    expect(S().drag).toBeNull();
  });
});
