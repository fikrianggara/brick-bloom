// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { topoOrder } from '../domain/graph';
import { saveProgress } from '../persistence/storage';
import { startPersistence } from '../persistSync';
import { presetBlueprint, progressLabel } from '../state/selectors';
import { useBloom } from '../state/store';
import { Gallery } from './Gallery';

const S = () => useBloom.getState();
const thumb = vi.fn((bp: { flowerId: string }) => (bp.flowerId === 'mawar' ? null : `data:image/png;base64,${bp.flowerId}`));
const card = (name: RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  thumb.mockClear();
  useBloom.setState({ flowerId: null, blueprint: null, placed: new Set(), galleryOpen: true, resumeOffer: null, mode: 'VIEW' });
});
afterEach(() => {
  cleanup();
  localStorage.clear(); // DBD §6: jsdom storage only
});

describe('TKT-006 AC-2: gallery shows 4 cards (name, bricks, steps, progress status)', () => {
  it('one card per preset in order with name, brick count and step count', () => {
    render(<Gallery thumbnail={thumb} />);
    const dialog = screen.getByRole('dialog', { name: 'Galeri bunga' });
    const cards = within(dialog).getAllByRole('button', { name: /brick/ });
    expect(cards).toHaveLength(4);
    expect(cards.map((c) => c.querySelector('h3')!.textContent)).toEqual(['Aster', 'Tulip', 'Mawar', 'Matahari']);
    for (const [name, id] of [[/Aster/, 'aster'], [/Tulip/, 'tulip'], [/Mawar/, 'mawar'], [/Matahari/, 'matahari']] as const) {
      const bp = presetBlueprint(id);
      expect(card(name).textContent).toContain(`${bp.bricks.length} brick`);
      expect(card(name).textContent).toContain(`${bp.stepCount} langkah`);
    }
  });

  it('status from storage: belum mulai / x% / selesai', () => {
    const tulip = presetBlueprint('tulip');
    const mawar = presetBlueprint('mawar');
    saveProgress(tulip, new Set(topoOrder(tulip).slice(0, 5)), 0);
    saveProgress(mawar, new Set(topoOrder(mawar)), 0);
    render(<Gallery thumbnail={thumb} />);
    expect(card(/Aster/).textContent).toContain('Belum mulai');
    expect(card(/Tulip/).textContent).toContain(`${Math.round((100 * 5) / tulip.bricks.length)}%`);
    expect(card(/Mawar/).textContent).toContain('Selesai');
  });

  it('progressLabel rounds and never shows 0% or 100% for partial progress', () => {
    expect(progressLabel(0, 36)).toBe('Belum mulai');
    expect(progressLabel(36, 36)).toBe('Selesai');
    expect(progressLabel(18, 36)).toBe('50%');
    expect(progressLabel(1, 400)).toBe('1%');
    expect(progressLabel(399, 400)).toBe('99%');
  });

  it('320×320 thumbnail image per card, swatch fallback when rendering failed', () => {
    render(<Gallery thumbnail={thumb} />);
    const img = card(/Aster/).querySelector('img')!;
    expect(img.getAttribute('src')).toBe('data:image/png;base64,aster');
    expect(img.getAttribute('width')).toBe('320');
    expect(img.getAttribute('height')).toBe('320');
    expect(card(/Mawar/).querySelector('img')).toBeNull();
    expect(card(/Mawar/).querySelector('.thumb-fallback')).not.toBeNull();
  });

  it('clicking a card loads the flower and closes the gallery', () => {
    render(<Gallery thumbnail={thumb} />);
    fireEvent.click(card(/Tulip/));
    expect(S().flowerId).toBe('tulip');
    expect(S().galleryOpen).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('FR-02 still works: a flower with partial progress offers Lanjutkan / Mulai ulang', () => {
    const stop = startPersistence();
    const mawar = presetBlueprint('mawar');
    saveProgress(mawar, new Set(topoOrder(mawar).slice(0, 3)), 0);
    render(<Gallery thumbnail={thumb} />);
    fireEvent.click(card(/Mawar/));
    expect(S().resumeOffer?.placedIds).toHaveLength(3);
    stop();
  });

  it('the current flower card just closes the gallery (progress kept); Kembali appears only with a flower', () => {
    render(<Gallery thumbnail={thumb} />);
    expect(screen.queryByRole('button', { name: /Kembali/ })).toBeNull();
    act(() => { S().selectFlower('aster'); S().setMode('BUILD'); S().removeAll(); S().openGallery(); });
    fireEvent.click(card(/Aster/));
    expect(S().galleryOpen).toBe(false);
    expect(S().placed.size).toBe(0);
    act(() => S().openGallery());
    fireEvent.click(screen.getByRole('button', { name: /Kembali/ }));
    expect(S().galleryOpen).toBe(false);
  });

  it('hidden when the gallery is closed', () => {
    useBloom.setState({ galleryOpen: false });
    render(<Gallery thumbnail={thumb} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
