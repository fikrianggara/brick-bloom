import { isComplete } from '../state/selectors';
import { useBloom } from '../state/store';

/**
 * Shown over BUILD whenever every brick is placed (derived, not a store mode — AFD §6.1).
 * Actions (FR-29): Lihat, Bongkar, Bunga lain (gallery). Entering BUILD with a complete flower
 * lands here too; "Mulai rakit" clears it as one undoable command.
 */
export function CompletionOverlay() {
  const blueprint = useBloom((s) => s.blueprint);
  const placed = useBloom((s) => s.placed);
  const mode = useBloom((s) => s.mode);
  const setMode = useBloom((s) => s.setMode);
  const removeAll = useBloom((s) => s.removeAll);
  const openGallery = useBloom((s) => s.openGallery);
  // Same as `3` then `D`: one undoable command, Ctrl+Z restores the flower.
  const disassembleAll = () => { setMode('DISASSEMBLE'); removeAll(); };
  if (mode !== 'BUILD' || !isComplete(blueprint, placed)) return null;
  return (
    <section role="dialog" aria-label="Bunga selesai" className="panel completion">
      <h2>{blueprint!.name} selesai</h2>
      <p className="muted">Semua {blueprint!.bricks.length} brick terpasang.</p>
      <div className="actions">
        <button type="button" className="btn" onClick={() => setMode('VIEW')}>Lihat</button>
        <button type="button" className="btn" onClick={disassembleAll}>Bongkar</button>
        <button type="button" className="btn" onClick={openGallery}>Bunga lain</button>
        <button type="button" className="btn primary" onClick={removeAll}>Mulai rakit</button>
      </div>
    </section>
  );
}
