import { SHORTCUTS } from '../interaction/shortcuts';
import { useBloom } from '../state/store';

/** Bottom hint bar: key caps from the shortcut table for the current mode. */
export function HintBar() {
  const mode = useBloom((s) => s.mode);
  return (
    <footer className="hints">
      {SHORTCUTS.filter((s) => s.hint && s.modes.includes(mode)).map((s) => (
        <span key={s.label}><kbd>{s.keys[0]}</kbd> {s.hint}</span>
      ))}
      <span>Seret untuk memutar · gulir untuk zoom</span>
    </footer>
  );
}
