import { useBloom, type Mode } from '../state/store';

const MODES: Array<{ mode: Mode; key: string; label: string; ready: boolean }> = [
  { mode: 'VIEW', key: '1', label: 'Lihat', ready: true },
  { mode: 'BUILD', key: '2', label: 'Rakit', ready: true },
  // DISASSEMBLE UI arrives in TKT-005 (key 3 already switches the store mode).
  { mode: 'DISASSEMBLE', key: '3', label: 'Bongkar', ready: false },
];

export function Toolbar({ name, mode }: { name: string | null; mode: Mode }) {
  const setMode = useBloom((s) => s.setMode);
  const helpOpen = useBloom((s) => s.helpOpen);
  const setHelpOpen = useBloom((s) => s.setHelpOpen);
  return (
    <header className="toolbar">
      <div className="brand">
        Brick Bloom{name && <> <span className="sep">·</span> <span>{name}</span></>}
      </div>
      <nav className="modes" aria-label="Mode">
        {MODES.map((m) => (
          <button
            key={m.mode}
            type="button"
            className="mode"
            aria-pressed={mode === m.mode}
            disabled={!m.ready}
            onClick={() => setMode(m.mode)}
          >
            <kbd>{m.key}</kbd> {m.label}
            {!m.ready && <span className="soon">segera</span>}
          </button>
        ))}
      </nav>
      <button type="button" className="mode" aria-label="Daftar shortcut" aria-pressed={helpOpen} onClick={() => setHelpOpen(!helpOpen)}>
        <kbd>?</kbd>
      </button>
    </header>
  );
}
