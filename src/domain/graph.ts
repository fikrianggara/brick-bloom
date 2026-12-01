import type { Blueprint } from './types';

/** Brick ids in dependency order (Kahn), stable w.r.t. blueprint order. Throws on a cycle. */
export function topoOrder(bp: Blueprint): string[] {
  const done = new Set<string>();
  const order: string[] = [];
  while (order.length < bp.bricks.length) {
    const next = bp.bricks.find((b) => !done.has(b.id) && b.dependsOn.every((d) => done.has(d)));
    if (!next) throw new Error(`topoOrder: cycle or missing dependency in ${bp.flowerId}`);
    done.add(next.id);
    order.push(next.id);
  }
  return order;
}

/** Direct dependents of `id`. */
export function dependents(bp: Blueprint, id: string): string[] {
  return bp.bricks.filter((b) => b.dependsOn.includes(id)).map((b) => b.id);
}

/** A placed brick is removable when none of its dependents are placed. */
export function isRemovable(bp: Blueprint, placed: ReadonlySet<string>, id: string): boolean {
  return placed.has(id) && dependents(bp, id).every((d) => !placed.has(d));
}

/** PRD FR-20: smallest step with an unplaced brick whose dependencies are all placed; null if none. */
export function activeStep(bp: Blueprint, placed: ReadonlySet<string>): number | null {
  let best: number | null = null;
  for (const b of bp.bricks) {
    if (placed.has(b.id) || !b.dependsOn.every((d) => placed.has(d))) continue;
    if (best === null || b.step < best) best = b.step;
  }
  return best;
}

/** True when every placed id exists and all of its dependencies are placed. */
export function isClosed(bp: Blueprint, placed: ReadonlySet<string>): boolean {
  const byId = new Map(bp.bricks.map((b) => [b.id, b]));
  for (const id of placed) {
    const b = byId.get(id);
    if (!b || !b.dependsOn.every((d) => placed.has(d))) return false;
  }
  return true;
}
