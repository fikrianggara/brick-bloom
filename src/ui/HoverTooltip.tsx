import type { PlacedBrick } from '../domain/types';
import { tooltipText } from './tooltip';

interface Props {
  hover: { brick: PlacedBrick; x: number; y: number } | null;
}

export function HoverTooltip({ hover }: Props) {
  if (!hover) return null;
  return (
    <div role="tooltip" className="tooltip" style={{ left: hover.x + 14, top: hover.y + 14 }}>
      {tooltipText(hover.brick)}
    </div>
  );
}
