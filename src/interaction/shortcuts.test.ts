// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { useBloom } from '../state/store';
import { handleKeyDown } from './shortcuts';

const key = (k: string, init: KeyboardEventInit = {}, target?: EventTarget) => {
  const e = new KeyboardEvent('keydown', { key: k, ...init });
  if (target) Object.defineProperty(e, 'target', { value: target });
  return e;
};

beforeEach(() => {
  useBloom.getState().selectFlower('aster');
});

describe('TKT-002 AC-4: E toggles explode 0 <-> 1', () => {
  it('E then E', () => {
    expect(useBloom.getState().explode).toBe(0);
    expect(handleKeyDown(key('e'))).toBe(true);
    expect(useBloom.getState().explode).toBe(1);
    handleKeyDown(key('E', { shiftKey: true }));
    expect(useBloom.getState().explode).toBe(0);
  });

  it('ignores auto-repeat, Ctrl/Cmd combos and text inputs', () => {
    handleKeyDown(key('e', { repeat: true }));
    handleKeyDown(key('e', { ctrlKey: true }));
    handleKeyDown(key('e', { metaKey: true }));
    handleKeyDown(key('e', {}, document.createElement('textarea')));
    expect(useBloom.getState().explode).toBe(0);
  });
});

describe('TKT-002 AC-5: R requests a camera reset', () => {
  it('R bumps cameraResetNonce', () => {
    const before = useBloom.getState().cameraResetNonce;
    expect(handleKeyDown(key('r'))).toBe(true);
    expect(useBloom.getState().cameraResetNonce).toBe(before + 1);
  });

  it('unknown keys are not handled', () => {
    expect(handleKeyDown(key('x'))).toBe(false);
  });
});
