// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PerspectiveCamera } from 'three';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startDirector, type TimelineFactory } from './animation/director';
import { resetDrag, setViewProvider, slotScreen } from './interaction/dragController';
import { applyView, computeCameraHome } from './render/camera';
import { useBloom } from './state/store';
import { installTestHooks } from './test-hooks';

const S = () => useBloom.getState();

beforeEach(() => {
  delete window.__bb;
  S().selectFlower('aster');
  useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [], drag: null });
});
afterEach(() => { setViewProvider(null); resetDrag(); delete window.__bb; });

describe('TKT-004 AC-8: window.__bb only in test mode; slotScreen returns the screen projection', () => {
  it('not installed for any other mode', () => {
    expect(installTestHooks('production')).toBe(false);
    expect(installTestHooks('development')).toBe(false);
    expect(window.__bb).toBeUndefined();
  });

  it('installed in test mode (the vitest MODE is "test"); state() is the live store state', () => {
    expect(import.meta.env.MODE).toBe('test');
    expect(installTestHooks()).toBe(true);
    expect(window.__bb!.state()).toBe(S());
    S().placeNext();
    expect(window.__bb!.state().placed.has('base-01')).toBe(true);
  });

  it('slotScreen(id) = projection of the slot through the canvas camera', () => {
    installTestHooks('test');
    expect(window.__bb!.slotScreen('base-01')).toBeNull(); // no canvas yet
    const camera = new PerspectiveCamera(45, 4 / 3, 0.1, 500);
    applyView(camera, computeCameraHome(S().blueprint!, 4 / 3));
    setViewProvider(() => ({ camera, rect: { left: 0, top: 40, width: 800, height: 600 } }));
    const p = window.__bb!.slotScreen('base-01')!;
    expect(p).toEqual(slotScreen('base-01'));
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(800);
    expect(p.y).toBeGreaterThan(40);
    expect(p.y).toBeLessThan(640);
  });

  it('idle() resolves once no timeline is active', async () => {
    let finish = () => {};
    const timeline: TimelineFactory = ({ onComplete }) => {
      finish = onComplete;
      const api = { to: () => api, progress: () => api, isActive: () => true, time: () => 0, kill() {} };
      return api;
    };
    const stop = startDirector({ timeline, reducedMotion: () => false });
    installTestHooks('test');
    S().placeNext();
    let done = false;
    const p = window.__bb!.idle().then(() => { done = true; });
    await new Promise((r) => setTimeout(r, 50));
    expect(done).toBe(false);
    finish();
    await p;
    expect(done).toBe(true);
    stop();
  });

  it('main.tsx installs it behind a literal import.meta.env.MODE check (dead code in production builds)', () => {
    const main = readFileSync(resolve(process.cwd(), 'src/main.tsx'), 'utf8');
    expect(main).toMatch(/if \(import\.meta\.env\.MODE === 'test'\)[^\n]*import\('\.\/test-hooks'\)/);
  });
});
