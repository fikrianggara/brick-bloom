import { COLORS } from '../domain/colors';
import { PARTS } from '../domain/parts';
import type { PlacedBrick } from '../domain/types';

/** Hover tooltip: part label · color label · Langkah n (AC-6). */
export function tooltipText(b: PlacedBrick): string {
  return `${PARTS[b.partId].label} · ${COLORS[b.color].label} · Langkah ${b.step}`;
}
