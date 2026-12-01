import { clearProgress } from '../persistence/storage';
import { useBloom } from '../state/store';

/** FR-02: a flower with saved, unfinished progress asks whether to continue. */
export function ResumeDialog() {
  const offer = useBloom((s) => s.resumeOffer);
  const blueprint = useBloom((s) => s.blueprint);
  const resume = useBloom((s) => s.resume);
  const dismiss = useBloom((s) => s.dismissResume);
  if (!offer || !blueprint) return null;
  // Mulai ulang: forget the saved progress and open the flower as on a fresh load (complete, VIEW).
  const restart = () => {
    clearProgress(blueprint.flowerId);
    dismiss();
  };
  return (
    <div className="backdrop">
      <section role="dialog" aria-modal="true" aria-label="Lanjutkan progres" className="panel resume">
        <h2>Lanjutkan {blueprint.name}?</h2>
        <p className="muted">
          Progres tersimpan: {offer.placedIds.length} / {blueprint.bricks.length} brick terpasang.
        </p>
        <div className="actions">
          <button type="button" className="btn" onClick={restart}>Mulai ulang</button>
          <button type="button" className="btn primary" onClick={resume} autoFocus>Lanjutkan</button>
        </div>
      </section>
    </div>
  );
}
