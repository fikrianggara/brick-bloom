import type { Blueprint } from './domain/types';
import { loadProgress, loadSettings, saveProgress, saveSettings } from './persistence/storage';
import { isComplete } from './state/selectors';
import { useBloom, type BloomState } from './state/store';

/**
 * Wires the store to persistence/ (TRD §4.6): settings at start, saved progress offered on
 * flower selection (FR-02), debounced progress writes (FR-42). Lives outside state/ and
 * persistence/ so each keeps its import rules (SYSTEM_ARCHITECTURE §2).
 */

/** FR-42: written ≤ 500 ms after a change. */
export const SAVE_DEBOUNCE_MS = 300;
export const TOAST_SAVE_FAILED = 'Progres tidak bisa disimpan';
export const TOAST_ADJUSTED = 'Bunga ini diperbarui; sebagian progres disesuaikan';

/** AFD §7: the save-failed toast appears once per session (page load). */
let saveFailedShown = false;
/** Test hook: start a new "session". */
export function resetPersistSession() {
  saveFailedShown = false;
}

function failed() {
  if (saveFailedShown) return;
  saveFailedShown = true;
  useBloom.getState().showToast(TOAST_SAVE_FAILED);
}

/** Offer saved progress for the selected flower when it is neither empty nor complete. */
function offerSaved(bp: Blueprint) {
  const p = loadProgress(bp);
  if (!p) return;
  const s = useBloom.getState();
  if (p.notice) s.showToast(TOAST_ADJUSTED);
  if (p.placedIds.length > 0 && !isComplete(bp, new Set(p.placedIds))) {
    s.offerResume({ placedIds: p.placedIds, explode: p.explode });
  }
}

export function startPersistence(): () => void {
  useBloom.getState().setSettings(loadSettings());
  let timer: ReturnType<typeof setTimeout> | null = null;
  const write = ({ blueprint, placed, explode }: BloomState) => {
    if (blueprint && !saveProgress(blueprint, placed, explode)) failed();
  };
  /** Write `state` now if a write is pending. */
  const flush = (state = useBloom.getState()) => {
    if (timer === null) return;
    clearTimeout(timer);
    timer = null;
    write(state);
  };
  const schedule = () => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => flush(), SAVE_DEBOUNCE_MS);
  };

  const initial = useBloom.getState().blueprint;
  if (initial) offerSaved(initial);

  const unsubscribe = useBloom.subscribe((s: BloomState, prev: BloomState) => {
    if (s.settings !== prev.settings && !saveSettings(s.settings)) failed();
    if (s.blueprint !== prev.blueprint) {
      flush(prev); // the previous flower's pending write
      if (s.blueprint) offerSaved(s.blueprint);
      return;
    }
    if (s.galleryOpen && !prev.galleryOpen) flush(); // gallery cards read storage (FR-01)
    if (s.resumeOffer) return; // saved progress stays untouched until the user chooses
    if (s.placed !== prev.placed || s.explode !== prev.explode) schedule();
  });

  const onHide = () => flush();
  globalThis.addEventListener?.('pagehide', onHide);
  return () => {
    globalThis.removeEventListener?.('pagehide', onHide);
    unsubscribe();
    flush();
  };
}
