import { isComplete } from '../state/selectors';
import { useBloom } from '../state/store';

/** Autoplay stagger between bricks (TRD §4.5). */
export const AUTOPLAY_MS = 120;

/**
 * Drives `autoplay`: while on (and in BUILD) calls placeNext() every AUTOPLAY_MS,
 * turns itself off when the flower is complete, and pauses when the tab is hidden
 * (AFD §7: resume manually with A). Returns a disposer.
 */
export function startAutoplay(doc: Document = document): () => void {
  let timer: ReturnType<typeof setInterval> | null = null;

  const tick = () => {
    const s = useBloom.getState();
    if (!s.autoplay || s.mode !== 'BUILD') return;
    s.placeNext();
    const after = useBloom.getState();
    if (isComplete(after.blueprint, after.placed) || after.placed === s.placed) after.setAutoplay(false);
  };

  const sync = () => {
    const on = useBloom.getState().autoplay;
    if (on && !timer) {
      timer = setInterval(tick, AUTOPLAY_MS);
      tick();
    } else if (!on && timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const onVisibility = () => { if (doc.hidden) useBloom.getState().setAutoplay(false); };

  const unsubscribe = useBloom.subscribe(sync);
  doc.addEventListener('visibilitychange', onVisibility);
  sync();
  return () => {
    unsubscribe();
    doc.removeEventListener('visibilitychange', onVisibility);
    if (timer) clearInterval(timer);
    timer = null;
  };
}
