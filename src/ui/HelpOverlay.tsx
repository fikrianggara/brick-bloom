import { SHORTCUTS } from '../interaction/shortcuts';
import { useBloom, type Mode } from '../state/store';

const MODE_LABEL: Record<Mode, string> = { VIEW: 'Lihat', BUILD: 'Rakit', DISASSEMBLE: 'Bongkar' };

/** `?` overlay: every row of the shortcut table (FR-41, AC-8). */
export function HelpOverlay() {
  const open = useBloom((s) => s.helpOpen);
  const setHelpOpen = useBloom((s) => s.setHelpOpen);
  if (!open) return null;
  return (
    <div className="backdrop" onClick={() => setHelpOpen(false)}>
      <div role="dialog" aria-modal="true" aria-label="Daftar shortcut" className="panel help" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <h2>Daftar shortcut</h2>
          <button type="button" className="btn" onClick={() => setHelpOpen(false)}>Tutup</button>
        </div>
        <table>
          <thead>
            <tr><th>Tombol</th><th>Aksi</th><th>Mode</th></tr>
          </thead>
          <tbody>
            {SHORTCUTS.map((s) => (
              <tr key={s.label}>
                <td className="keys">{s.keys.map((k) => <kbd key={k}>{k}</kbd>)}</td>
                <td>{s.label}</td>
                <td className="muted">{s.modes.length === 3 ? 'semua' : s.modes.map((m) => MODE_LABEL[m]).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
