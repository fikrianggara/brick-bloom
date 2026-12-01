import { COLORS } from '../domain/colors';
import { FLOWER_IDS } from '../domain/presets';
import type { FlowerId } from '../domain/types';
import { loadProgress } from '../persistence/storage';
import { flowerThumbnail, GALLERY_THUMB_SIZE, type FlowerThumbRenderer } from '../render/thumbnails';
import { presetBlueprint, progressLabel } from '../state/selectors';
import { useBloom } from '../state/store';

/**
 * Gallery (FR-01, AFD §6.1 GALLERY): one card per preset with a 320×320 thumbnail, brick and
 * step counts and the saved progress status. The app starts here; `G` opens it from any mode.
 */
export function Gallery({ thumbnail = flowerThumbnail }: { thumbnail?: FlowerThumbRenderer }) {
  const open = useBloom((s) => s.galleryOpen);
  const current = useBloom((s) => s.flowerId);
  const selectFlower = useBloom((s) => s.selectFlower);
  const closeGallery = useBloom((s) => s.closeGallery);
  if (!open) return null;
  // The current flower keeps its in-memory state; others load (and may offer to resume, FR-02).
  const pick = (id: FlowerId) => (id === current ? closeGallery() : selectFlower(id));
  return (
    <section role="dialog" aria-label="Galeri bunga" className="gallery">
      <div className="gallery-head">
        <div>
          <h2>Pilih bunga</h2>
          <p className="muted">Rakit bunga brick langkah demi langkah.</p>
        </div>
        {current && (
          <button type="button" className="btn" onClick={closeGallery}>
            <kbd>Esc</kbd> Kembali
          </button>
        )}
      </div>
      <ul className="gallery-grid">
        {FLOWER_IDS.map((id) => {
          const bp = presetBlueprint(id);
          const saved = loadProgress(bp);
          const status = progressLabel(saved?.placedIds.length ?? 0, bp.bricks.length);
          const src = thumbnail(bp);
          const accent = bp.bricks.find((b) => b.id.startsWith('petal-'))?.color ?? 'white';
          return (
            <li key={id}>
              <button
                type="button"
                className="card"
                aria-current={id === current || undefined}
                aria-label={`${bp.name}, ${bp.bricks.length} brick, ${bp.stepCount} langkah, ${status}`}
                onClick={() => pick(id)}
              >
                {src
                  ? <img src={src} alt="" width={GALLERY_THUMB_SIZE} height={GALLERY_THUMB_SIZE} draggable={false} />
                  : <span className="thumb-fallback" style={{ borderColor: COLORS[accent].hex }} />}
                <h3>{bp.name}</h3>
                <span className="card-meta muted">{bp.bricks.length} brick · {bp.stepCount} langkah</span>
                <span className={status === 'Selesai' ? 'card-status done' : 'card-status'}>{status}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
