import type { PlacedBrick } from '../domain/types';
import { BLOCKED_TIP, removability } from '../interaction/disassemble';
import { useBloom } from '../state/store';
import { tooltipText } from './tooltip';

interface Props {
  hover: { brick: PlacedBrick; x: number; y: number } | null;
}

/** Brick tooltip; in DISASSEMBLE a supporting brick explains why it cannot be removed (FR-31). */
export function HoverTooltip({ hover }: Props) {
  // Re-render when removability can change.
  const placed = useBloom((s) => s.placed);
  useBloom((s) => s.mode);
  // A brick that is leaving (removed, still animating) has no tooltip.
  if (!hover || !placed.has(hover.brick.id)) return null;
  const blocked = removability(hover.brick.id) === 'blocked';
  return (
    <div role="tooltip" className={blocked ? 'tooltip warn' : 'tooltip'} style={{ left: hover.x + 14, top: hover.y + 14 }}>
      {blocked ? BLOCKED_TIP : tooltipText(hover.brick)}
    </div>
  );
}
