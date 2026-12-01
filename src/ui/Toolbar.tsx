import type { Mode } from '../state/store';

const MODES: Array<{ mode: Mode; key: string; label: string; ready: boolean }> = [
  { mode: 'VIEW', key: '1', label: 'Lihat', ready: true },
  { mode: 'BUILD', key: '2', label: 'Rakit', ready: false },
  { mode: 'DISASSEMBLE', key: '3', label: 'Bongkar', ready: false },
];

export function Toolbar({ name, mode }: { name: string | null; mode: Mode }) {
  return (
    <header className="toolbar">
      <div className="brand">
        Brick Bloom{name && <> <span className="sep">·</span> <span>{name}</span></>}
      </div>
      <nav className="modes" aria-label="Mode">
        {MODES.map((m) => (
          <button key={m.mode} type="button" className="mode" aria-pressed={mode === m.mode} disabled={!m.ready}>
            <kbd>{m.key}</kbd> {m.label}
            {!m.ready && <span className="soon">segera</span>}
          </button>
        ))}
      </nav>
    </header>
  );
}
