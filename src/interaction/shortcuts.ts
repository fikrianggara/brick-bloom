import { useBloom, type Mode } from '../state/store';

const ALL: Mode[] = ['VIEW', 'BUILD', 'DISASSEMBLE'];
const EDIT: Mode[] = ['BUILD', 'DISASSEMBLE'];

/** Space/→ at most one action per this many ms (TRD §4.4). */
export const PLACE_RATE_MS = 120;

/** `key` is `KeyboardEvent.key` lower-cased; shift undefined = either; mod = Ctrl or Cmd. */
interface Combo { key: string; shift?: boolean; mod?: boolean }

export interface Shortcut {
  /** Key caps shown in the `?` overlay / hint bar. */
  keys: string[];
  label: string;
  modes: Mode[];
  combos: Combo[];
  run(): void;
  /** Auto-repeat allowed, rate-limited to PLACE_RATE_MS. */
  rateLimited?: boolean;
  /** Short text for the hint bar (shown with keys[0]); rows without it stay out of the bar. */
  hint?: string;
}

const s = () => useBloom.getState();

/** Esc closes the topmost overlay (help, settings, then the gallery when a flower is loaded). */
function escape() {
  const st = s();
  st.cancelDrag();
  st.setAutoplay(false);
  if (st.helpOpen) st.setHelpOpen(false);
  else if (st.settingsOpen) st.setSettingsOpen(false);
  else if (st.galleryOpen) st.closeGallery();
}

/** The single shortcut table (TRD §4.4); also rendered by the `?` overlay. */
export const SHORTCUTS: readonly Shortcut[] = [
  { keys: ['1'], label: 'Mode lihat', modes: ALL, combos: [{ key: '1' }], run: () => s().setMode('VIEW') },
  { keys: ['2'], label: 'Mode rakit', modes: ALL, combos: [{ key: '2' }], run: () => s().setMode('BUILD') },
  { keys: ['3'], label: 'Mode bongkar', modes: ALL, combos: [{ key: '3' }], run: () => s().setMode('DISASSEMBLE') },
  {
    keys: ['Space', '→'], label: 'Pasang brick berikutnya', modes: ['BUILD'], rateLimited: true, hint: 'pasang',
    combos: [{ key: ' ', shift: false }, { key: 'arrowright', shift: false }], run: () => s().placeNext(),
  },
  {
    keys: ['Shift+Space'], label: 'Selesaikan langkah', modes: ['BUILD'], hint: 'langkah',
    combos: [{ key: ' ', shift: true }], run: () => s().completeStep(),
  },
  {
    keys: ['←', 'Backspace', 'Ctrl/Cmd+Z'], label: 'Urungkan', modes: EDIT, hint: 'undo',
    combos: [{ key: 'backspace' }, { key: 'arrowleft', shift: false }, { key: 'z', mod: true, shift: false }],
    run: () => s().undo(),
  },
  {
    keys: ['Ctrl/Cmd+Shift+Z'], label: 'Ulangi', modes: EDIT,
    combos: [{ key: 'z', mod: true, shift: true }], run: () => s().redo(),
  },
  { keys: ['A'], label: 'Rakit otomatis (mulai/berhenti)', modes: ['BUILD'], hint: 'auto', combos: [{ key: 'a' }], run: () => s().setAutoplay(!s().autoplay) },
  { keys: ['D'], label: 'Bongkar semua', modes: ['VIEW', 'DISASSEMBLE'], hint: 'bongkar semua', combos: [{ key: 'd' }], run: () => s().removeAll() },
  { keys: ['E'], label: 'Explode', modes: ALL, hint: 'explode', combos: [{ key: 'e' }], run: () => s().toggleExplode() },
  { keys: ['H'], label: 'Petunjuk slot berikutnya', modes: ['BUILD'], hint: 'petunjuk', combos: [{ key: 'h' }], run: () => s().showHint() },
  { keys: ['R'], label: 'Reset kamera', modes: ALL, hint: 'reset kamera', combos: [{ key: 'r' }], run: () => s().resetCamera() },
  {
    keys: ['G'], label: 'Galeri', modes: ALL, hint: 'galeri', combos: [{ key: 'g' }],
    run: () => (s().galleryOpen ? s().closeGallery() : s().openGallery()),
  },
  { keys: ['M'], label: 'Suara (bisu/aktif)', modes: ALL, combos: [{ key: 'm' }], run: () => s().toggleMute() },
  {
    keys: ['Esc'], label: 'Batalkan drag / hentikan otomatis / tutup overlay', modes: ALL, combos: [{ key: 'escape' }],
    run: escape,
  },
  { keys: ['?'], label: 'Daftar shortcut', modes: ALL, hint: 'bantuan', combos: [{ key: '?' }], run: () => s().setHelpOpen(!s().helpOpen) },
];

const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'button']);

function isTyping(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && !NON_TEXT_INPUTS.has(target.type);
}

function matches(c: Combo, e: KeyboardEvent, key: string): boolean {
  if (c.key !== key) return false;
  if (Boolean(c.mod) !== (e.ctrlKey || e.metaKey)) return false;
  return c.shift === undefined || c.shift === e.shiftKey;
}

const keyOf = (r: Shortcut) => r.keys[0];

/**
 * TKT-006 polish b: a modal (resume dialog, settings popover) leaves only Esc; the help overlay
 * also lets `?` close it; the gallery allows only G, M, ? and Esc.
 */
function allowedNow(row: Shortcut, st: ReturnType<typeof s>): boolean {
  const k = keyOf(row);
  if (k === 'Esc') return true;
  if (st.resumeOffer || st.settingsOpen) return false;
  if (st.helpOpen) return k === '?';
  if (st.galleryOpen) return k === 'G' || k === 'M' || k === '?';
  return true;
}

let lastPlace = -Infinity;

/** Test hook: forget the Space/→ rate-limit window. */
export function resetShortcuts() {
  lastPlace = -Infinity;
}

/** Returns true when the key was handled (caller should preventDefault). */
export function handleKeyDown(e: KeyboardEvent): boolean {
  const key = e.key.toLowerCase();
  if (e.altKey || isTyping(e.target)) return false;
  // A focused slider keeps its arrow keys.
  if (key.startsWith('arrow') && e.target instanceof HTMLInputElement && e.target.type === 'range') return false;
  const st = useBloom.getState();
  const row = SHORTCUTS.find((r) => r.modes.includes(st.mode) && r.combos.some((c) => matches(c, e, key)));
  if (!row || !allowedNow(row, st)) return false;
  if (row.rateLimited) {
    const now = Date.now();
    if (now - lastPlace < PLACE_RATE_MS) return true; // swallowed: no queue, no page scroll
    lastPlace = now;
  } else if (e.repeat) {
    return false;
  }
  row.run();
  return true;
}
