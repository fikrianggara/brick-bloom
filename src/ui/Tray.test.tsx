// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDrag } from '../interaction/dragController';
import { useBloom } from '../state/store';
import { Tray, TIP_DONE, TIP_NOT_NEEDED } from './Tray';

const S = () => useBloom.getState();
const STEPS_1_TO_10 = ['base-01', 'stem-01', 'stem-02', 'leaf-01', 'stem-03', 'stem-04', 'stem-05', 'leaf-02', 'stem-06', 'stem-07', 'stem-08', 'hub-01'];

const thumb = vi.fn((p: string, c: string) => (p === 'petal-1x2' ? null : `data:image/png;base64,${p}-${c}`));
const items = () => screen.getAllByRole('button');
const item = (name: RegExp) => screen.getByRole('button', { name });

function build(placed: string[] = []) {
  useBloom.setState({ placed: new Set(placed), mode: 'BUILD', history: [], future: [], drag: null });
}

beforeEach(() => {
  S().selectFlower('aster');
  build();
  thumb.mockClear();
});
afterEach(() => { resetDrag(); cleanup(); });

describe('TKT-004 AC-6: tray shows the active step parts with remaining counts and dims the others', () => {
  it('one item per (part, color) of the flower; active-step ones show ×remaining and are enabled', () => {
    build(['base-01', 'stem-01', 'stem-02']); // step 4: leaf + stem
    render(<Tray thumbnail={thumb} />);
    expect(screen.getByRole('region', { name: 'Tray' })).toBeTruthy();
    expect(items()).toHaveLength(6);
    const stem = item(/Bata bulat 1×1 Hijau tua/);
    expect(stem.textContent).toContain('×1');
    expect(stem.getAttribute('aria-disabled')).toBe('false');
    expect(item(/Daun 1×4/).getAttribute('aria-disabled')).toBe('false');
  });

  // TKT-006 polish a (intentional change): a part still needed later shows "nanti ×n", not ×0.
  it('parts of later steps are dimmed, disabled, "nanti ×n", with the tooltip "Belum dibutuhkan di langkah ini"', () => {
    render(<Tray thumbnail={thumb} />);
    const petal = item(/Kelopak 1×2 Putih/);
    expect(petal.getAttribute('aria-disabled')).toBe('true');
    expect(petal.className).toContain('dim');
    expect(petal.textContent).toContain('nanti ×12');
    expect(petal.textContent).not.toContain('×0');
    expect(TIP_NOT_NEEDED).toBe('Belum dibutuhkan di langkah ini');
    expect(petal.getAttribute('data-tip')).toBe(TIP_NOT_NEEDED);
    expect(item(/Plate 4×4 Terakota/).getAttribute('data-tip')).toBeNull();
  });

  it('petal step: ×12, counts down as petals are placed', () => {
    build(STEPS_1_TO_10);
    render(<Tray thumbnail={thumb} />);
    expect(item(/Kelopak 1×2/).textContent).toContain('×12');
    act(() => { S().place(['petal-L1-01', 'petal-L1-02']); });
    expect(item(/Kelopak 1×2/).textContent).toContain('×10');
  });

  it('pointerdown on an enabled item starts a drag; on a dimmed one it does not', () => {
    render(<Tray thumbnail={thumb} />);
    fireEvent.pointerDown(item(/Kelopak 1×2/), { clientX: 10, clientY: 10 });
    expect(S().drag).toBeNull();
    fireEvent.pointerDown(item(/Plate 4×4/), { clientX: 10, clientY: 10 });
    expect(S().drag).toMatchObject({ partId: 'plate-4x4', color: 'terracotta', candidateIds: ['base-01'] });
  });

  it('thumbnail image when rendered, CSS color swatch fallback otherwise', () => {
    render(<Tray thumbnail={thumb} />);
    expect(item(/Plate 4×4/).querySelector('img')!.getAttribute('src')).toBe('data:image/png;base64,plate-4x4-terracotta');
    const petal = item(/Kelopak 1×2/);
    expect(petal.querySelector('img')).toBeNull();
    expect(petal.querySelector('.swatch')).not.toBeNull();
  });

  it('only in BUILD', () => {
    S().setMode('VIEW');
    render(<Tray thumbnail={thumb} />);
    expect(screen.queryByRole('region', { name: 'Tray' })).toBeNull();
  });
});

describe('TKT-006 polish a: ×0 only means done', () => {
  it('a part with nothing left in the flower shows ×0; one still needed later shows nanti', () => {
    build(['base-01', 'stem-01', 'stem-02']); // step 4
    render(<Tray thumbnail={thumb} />);
    const plate = item(/Plate 4×4 Terakota/);
    expect(plate.textContent).toContain('×0');
    expect(plate.textContent).not.toContain('nanti');
    expect(plate.querySelector('.tray-count.done')).not.toBeNull();
    expect(plate.getAttribute('data-tip')).toBe(TIP_DONE);
    // stem: 1 in this step, 5 more later — the active count wins
    expect(item(/Bata bulat 1×1 Hijau tua/).textContent).toContain('×1');
    expect(item(/Hub kelopak 2×2/).textContent).toContain('nanti ×1');
  });
});
