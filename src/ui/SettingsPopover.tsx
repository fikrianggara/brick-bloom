import type { Settings } from '../state/store';
import { useBloom } from '../state/store';

const MOTION: Array<{ value: Settings['reducedMotion']; label: string }> = [
  { value: null, label: 'Ikuti sistem' },
  { value: true, label: 'Aktif' },
  { value: false, label: 'Nonaktif' },
];

/** ⚙ popover (DBD §3.6): mute (FR-43) and reduced motion override (FR-44). Esc or Tutup closes it. */
export function SettingsPopover() {
  const open = useBloom((s) => s.settingsOpen);
  const settings = useBloom((s) => s.settings);
  const setSettings = useBloom((s) => s.setSettings);
  const setOpen = useBloom((s) => s.setSettingsOpen);
  if (!open) return null;
  return (
    <div className="popover-layer" onClick={() => setOpen(false)}>
      <section role="dialog" aria-label="Pengaturan" className="panel settings" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <h2>Pengaturan</h2>
          <button type="button" className="btn" onClick={() => setOpen(false)}>Tutup</button>
        </div>
        <label className="setting-row">
          <input type="checkbox" checked={settings.muted} onChange={(e) => setSettings({ muted: e.currentTarget.checked })} />
          <span>Bisukan suara</span> <kbd>M</kbd>
        </label>
        <fieldset className="setting-group">
          <legend>Kurangi gerakan</legend>
          {MOTION.map((m) => (
            <label key={m.label} className="setting-row">
              <input
                type="radio" name="reduced-motion" checked={settings.reducedMotion === m.value}
                onChange={() => setSettings({ reducedMotion: m.value })}
              />
              <span>{m.label}</span>
            </label>
          ))}
        </fieldset>
      </section>
    </div>
  );
}
