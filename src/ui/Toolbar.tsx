import { useBloom, type Mode } from '../state/store';

const MODES: Array<{ mode: Mode; key: string; label: string; ready: boolean }> = [
  { mode: 'VIEW', key: '1', label: 'Lihat', ready: true },
  { mode: 'BUILD', key: '2', label: 'Rakit', ready: true },
  { mode: 'DISASSEMBLE', key: '3', label: 'Bongkar', ready: true },
];

/** Line gear icon (SVG, not an emoji glyph). */
function GearIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="8" cy="8" r="2.2" />
      <path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" />
    </svg>
  );
}

export function Toolbar({ name, mode }: { name: string | null; mode: Mode }) {
  const setMode = useBloom((s) => s.setMode);
  const helpOpen = useBloom((s) => s.helpOpen);
  const setHelpOpen = useBloom((s) => s.setHelpOpen);
  const galleryOpen = useBloom((s) => s.galleryOpen);
  const openGallery = useBloom((s) => s.openGallery);
  const closeGallery = useBloom((s) => s.closeGallery);
  const muted = useBloom((s) => s.settings.muted);
  const toggleMute = useBloom((s) => s.toggleMute);
  const settingsOpen = useBloom((s) => s.settingsOpen);
  const setSettingsOpen = useBloom((s) => s.setSettingsOpen);
  return (
    <header className="toolbar">
      <div className="brand">
        Brick Bloom{name && <> <span className="sep">·</span> <span>{name}</span></>}
      </div>
      {!galleryOpen && (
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
      )}
      <div className="tools">
        <button type="button" className="mode" aria-pressed={galleryOpen} onClick={galleryOpen ? closeGallery : openGallery}>
          <kbd>G</kbd> Galeri
        </button>
        <button type="button" className="mode" aria-pressed={muted} onClick={toggleMute}>
          <kbd>M</kbd> Suara <span className="muted">{muted ? 'bisu' : 'aktif'}</span>
        </button>
        <button
          type="button" className="mode icon" aria-label="Pengaturan" aria-haspopup="dialog" aria-pressed={settingsOpen}
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          <GearIcon />
        </button>
        <button type="button" className="mode icon" aria-label="Daftar shortcut" aria-pressed={helpOpen} onClick={() => setHelpOpen(!helpOpen)}>
          <kbd>?</kbd>
        </button>
      </div>
    </header>
  );
}
