import { activeStep, topoOrder } from '../domain/graph';
import { PARTS } from '../domain/parts';
import type { Blueprint, PlacedBrick } from '../domain/types';

const orderMemo = new WeakMap<Blueprint, string[]>();

/** topoOrder memoized per blueprint. */
export function order(bp: Blueprint): string[] {
  let o = orderMemo.get(bp);
  if (!o) {
    o = topoOrder(bp);
    orderMemo.set(bp, o);
  }
  return o;
}

const byIdMemo = new WeakMap<Blueprint, Map<string, PlacedBrick>>();
export function brickById(bp: Blueprint, id: string): PlacedBrick | undefined {
  let m = byIdMemo.get(bp);
  if (!m) {
    m = new Map(bp.bricks.map((b) => [b.id, b]));
    byIdMemo.set(bp, m);
  }
  return m.get(id);
}

/**
 * Unplaced bricks of the active step that can be placed now (deps placed or
 * placed earlier in this list), in topoOrder.
 */
export function activeStepPlaceable(bp: Blueprint, placed: ReadonlySet<string>): string[] {
  const step = activeStep(bp, placed);
  if (step === null) return [];
  const have = new Set(placed);
  const out: string[] = [];
  for (const id of order(bp)) {
    const b = brickById(bp, id)!;
    if (b.step !== step || have.has(id) || !b.dependsOn.every((d) => have.has(d))) continue;
    have.add(id);
    out.push(id);
  }
  return out;
}

/** Target of placeNext(): first placeable brick of the active step in topoOrder (AC-2). */
export function nextTarget(bp: Blueprint, placed: ReadonlySet<string>): string | null {
  return activeStepPlaceable(bp, placed)[0] ?? null;
}

/** Unplaced bricks of the active step (slot markers, remaining count). */
export function activeStepRemaining(bp: Blueprint, placed: ReadonlySet<string>): PlacedBrick[] {
  const step = activeStep(bp, placed);
  if (step === null) return [];
  return bp.bricks.filter((b) => b.step === step && !placed.has(b.id));
}

export const isComplete = (bp: Blueprint | null, placed: ReadonlySet<string>) =>
  bp !== null && placed.size === bp.bricks.length;

const isPetal = (b: PlacedBrick) => b.group === 'head' && PARTS[b.partId].kind === 'organic';

function brickLabel(bp: Blueprint, b: PlacedBrick): string {
  switch (b.group) {
    case 'base': return 'Dasar';
    case 'stem': return 'Batang';
    case 'leaf': return 'Daun';
    case 'center': return 'Tengah';
    case 'head': {
      if (!isPetal(b)) return 'Hub';
      const petalSteps = [...new Set(bp.bricks.filter(isPetal).map((x) => x.step))].sort((x, y) => x - y);
      return `Kelopak lapis ${petalSteps.indexOf(b.step) + 1}`;
    }
  }
}

/** Group label of a step (AC-9): unique labels of its bricks in topoOrder, joined with " + ". */
export function stepLabel(bp: Blueprint, step: number): string {
  const labels: string[] = [];
  for (const id of order(bp)) {
    const b = brickById(bp, id)!;
    if (b.step !== step) continue;
    const l = brickLabel(bp, b);
    if (!labels.includes(l)) labels.push(l);
  }
  return labels.join(' + ');
}
