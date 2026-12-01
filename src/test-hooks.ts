import { getDirector } from './animation/director';
import { dragBusy, slotScreen } from './interaction/dragController';
import { useBloom, type BloomState } from './state/store';

/** E2E hook (TRD §5). Loaded by main.tsx only when MODE === 'test'. */
export interface BbHook {
  state: () => BloomState;
  slotScreen: (id: string) => { x: number; y: number } | null;
  /** Resolves when no animation timeline (or drag cancel) is running. */
  idle: () => Promise<void>;
}

declare global {
  interface Window { __bb?: BbHook }
}

const POLL_MS = 16;

const busy = () => Boolean(getDirector()?.busy()) || dragBusy();

export function installTestHooks(mode: string = import.meta.env.MODE): boolean {
  if (mode !== 'test') return false;
  window.__bb = {
    state: () => useBloom.getState(),
    slotScreen,
    idle: () => new Promise((resolve) => {
      const check = () => (busy() ? setTimeout(check, POLL_MS) : resolve());
      check();
    }),
  };
  return true;
}
