import type { PointerEvent } from 'react';
import { COLORS } from '../domain/colors';
import { PARTS } from '../domain/parts';
import { startDrag } from '../interaction/dragController';
import { thumbnail as defaultThumbnail, type ThumbRenderer } from '../render/thumbnails';
import { trayItems, type TrayItem } from '../state/selectors';
import { useBloom } from '../state/store';

export const TIP_NOT_NEEDED = 'Belum dibutuhkan di langkah ini';
const TIP_BLOCKED = 'Pasang penopangnya dulu';

/** Tray along the bottom in BUILD (FR-21, AFD §8): drag a part of the active step onto its slot. */
export function Tray({ thumbnail = defaultThumbnail }: { thumbnail?: ThumbRenderer }) {
  const blueprint = useBloom((s) => s.blueprint);
  const placed = useBloom((s) => s.placed);
  const mode = useBloom((s) => s.mode);
  if (!blueprint || mode !== 'BUILD') return null;
  return (
    <section className="tray" aria-label="Tray">
      {trayItems(blueprint, placed).map((it) => (
        <TrayButton key={`${it.partId}|${it.color}`} item={it} src={thumbnail(it.partId, it.color)} />
      ))}
    </section>
  );
}

function TrayButton({ item, src }: { item: TrayItem; src: string | null }) {
  const { partId, color, remaining, enabled } = item;
  const tip = enabled ? null : remaining === 0 ? TIP_NOT_NEEDED : TIP_BLOCKED;
  const down = (e: PointerEvent) => {
    if (!enabled || e.button > 0) return;
    e.preventDefault(); // no text selection / focus steal while dragging
    startDrag(partId, color, e.clientX, e.clientY);
  };
  return (
    <button
      type="button"
      className={enabled ? 'tray-item' : 'tray-item dim'}
      aria-disabled={!enabled}
      data-tip={tip ?? undefined}
      onPointerDown={down}
    >
      {src
        ? <img src={src} alt="" width={40} height={40} draggable={false} />
        : <span className="swatch" style={{ background: COLORS[color].hex }} />}
      <span className="tray-label">
        <span>{PARTS[partId].label}</span> <span className="muted">{COLORS[color].label}</span>
      </span>
      <span className="tray-count">×{remaining}</span>
    </button>
  );
}
