import { useBloom } from '../state/store';

/** VIEW-mode shortcuts (TRD §4.4); the full table arrives with TKT-003. */
const ACTIONS: Record<string, () => void> = {
  e: () => useBloom.getState().toggleExplode(),
  r: () => useBloom.getState().resetCamera(),
};

const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'button']);

function isTyping(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && !NON_TEXT_INPUTS.has(target.type);
}

/** Returns true when the key was handled. */
export function handleKeyDown(e: KeyboardEvent): boolean {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return false;
  const action = ACTIONS[e.key.toLowerCase()];
  if (!action) return false;
  action();
  return true;
}
