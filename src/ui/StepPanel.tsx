import { activeStep } from '../domain/graph';
import { activeStepRemaining, stepLabel } from '../state/selectors';
import { useBloom } from '../state/store';

/** Left panel in BUILD: Langkah n / total, group label, remaining bricks (FR-29, AC-9). */
export function StepPanel() {
  const blueprint = useBloom((s) => s.blueprint);
  const placed = useBloom((s) => s.placed);
  const mode = useBloom((s) => s.mode);
  const autoplay = useBloom((s) => s.autoplay);
  if (!blueprint || mode !== 'BUILD') return null;
  const step = activeStep(blueprint, placed);
  const total = blueprint.stepCount;
  return (
    <aside className="step-panel" aria-label="Langkah">
      <div className="step-n">
        <span className="muted">Langkah</span> <strong>{step ?? total} / {total}</strong>
      </div>
      <hr />
      {step === null ? (
        <div className="step-group">Selesai</div>
      ) : (
        <>
          <div className="step-group">{stepLabel(blueprint, step)}</div>
          <div className="muted">{activeStepRemaining(blueprint, placed).length} brick tersisa</div>
          <div className="step-hint"><kbd>H</kbd> Petunjuk</div>
        </>
      )}
      {autoplay && <div className="step-auto">Rakit otomatis…</div>}
    </aside>
  );
}
