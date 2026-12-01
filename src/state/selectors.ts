import { buildFlower } from '../domain/generator/buildFlower';
import { activeStep, topoOrder } from '../domain/graph';
import { PARTS } from '../domain/parts';
import { PRESETS } from '../domain/presets';
import type { Blueprint, ColorId, FlowerId, PartId, PlacedBrick } from '../domain/types';
import type { BloomState } from './store';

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

/** Drag candidates (TRD §4.4): unplaced active-step bricks of this part + color whose dependencies are placed. */
export function dragCandidates(bp: Blueprint, placed: ReadonlySet<string>, partId: PartId, color: ColorId): string[] {
  return activeStepRemaining(bp, placed)
    .filter((b) => b.partId === partId && b.color === color && b.dependsOn.every((d) => placed.has(d)))
    .map((b) => b.id);
}

export interface TrayItem {
  partId: PartId;
  color: ColorId;
  /** Unplaced bricks of this (part, color) in the active step. */
  remaining: number;
  /** Unplaced bricks of this (part, color) in later steps (tray shows "nanti", TKT-006). */
  later: number;
  /** A drag can start (at least one candidate). */
  enabled: boolean;
}

/** Tray (FR-21): every distinct (part, color) of the flower in build order; only active-step ones are draggable. */
export function trayItems(bp: Blueprint, placed: ReadonlySet<string>): TrayItem[] {
  const remaining = activeStepRemaining(bp, placed);
  const step = activeStep(bp, placed);
  const seen = new Set<string>();
  const out: TrayItem[] = [];
  for (const id of order(bp)) {
    const { partId, color } = brickById(bp, id)!;
    const key = `${partId}/${color}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      partId, color,
      remaining: remaining.filter((b) => b.partId === partId && b.color === color).length,
      later: step === null ? 0 : bp.bricks.filter((b) => b.step > step && b.partId === partId && b.color === color && !placed.has(b.id)).length,
      enabled: dragCandidates(bp, placed, partId, color).length > 0,
    });
  }
  return out;
}

/** OrbitControls are off while dragging (AFD §6.3). */
export const orbitEnabled = (s: Pick<BloomState, 'drag'>) => s.drag === null;

const presetMemo = new Map<FlowerId, Blueprint>();
/** Blueprint of a preset, built once (gallery cards, prewarm). */
export function presetBlueprint(id: FlowerId): Blueprint {
  let bp = presetMemo.get(id);
  if (!bp) {
    bp = buildFlower(PRESETS[id]);
    presetMemo.set(id, bp);
  }
  return bp;
}

/** FR-01 status: "Belum mulai" (nothing placed / no record), "x%" or "Selesai". */
export function progressLabel(placedCount: number, total: number): string {
  if (placedCount <= 0) return 'Belum mulai';
  if (placedCount >= total) return 'Selesai';
  return `${Math.max(1, Math.min(99, Math.round((100 * placedCount) / total)))}%`;
}
