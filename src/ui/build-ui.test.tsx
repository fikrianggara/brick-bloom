// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SHORTCUTS } from '../interaction/shortcuts';
import { useBloom } from '../state/store';
import { CompletionOverlay } from './CompletionOverlay';
import { HelpOverlay } from './HelpOverlay';
import { HintBar } from './HintBar';
import { StepPanel } from './StepPanel';
import { Toolbar } from './Toolbar';

const S = () => useBloom.getState();

function partialBuild(n: number) {
  useBloom.setState({ placed: new Set(), mode: 'BUILD', history: [], future: [], helpOpen: false, autoplay: false });
  for (let i = 0; i < n; i++) S().placeNext();
}

beforeEach(() => { S().selectFlower('aster'); useBloom.setState({ helpOpen: false }); });
afterEach(cleanup);

describe('TKT-003 AC-8: ? overlay renders every row of the shortcut table', () => {
  it('one row per SHORTCUTS entry with all key caps and the label', () => {
    useBloom.setState({ helpOpen: true });
    render(<HelpOverlay />);
    const dialog = screen.getByRole('dialog', { name: 'Daftar shortcut' });
    const rows = within(dialog).getAllByRole('row').slice(1); // minus header
    expect(rows).toHaveLength(SHORTCUTS.length);
    SHORTCUTS.forEach((s, i) => {
      const row = rows[i]!;
      expect(row.textContent).toContain(s.label);
      expect(within(row).getAllByText((_, el) => el?.tagName === 'KBD').map((k) => k.textContent)).toEqual(s.keys);
    });
  });

  it('hidden when closed; Tutup closes it', () => {
    const { rerender } = render(<HelpOverlay />);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { S().setHelpOpen(true); });
    rerender(<HelpOverlay />);
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(S().helpOpen).toBe(false);
  });

  it('opened from the toolbar ? button', () => {
    render(<Toolbar name="Aster" mode="VIEW" />);
    fireEvent.click(screen.getByRole('button', { name: /Daftar shortcut/ }));
    expect(S().helpOpen).toBe(true);
  });
});

describe('TKT-003 AC-9: step panel shows n / total and the active step group', () => {
  it.each([
    [0, 'Langkah 1 / 12', 'Dasar', '1 brick tersisa'],
    [4, 'Langkah 4 / 12', 'Daun + Batang', '1 brick tersisa'],
    [12, 'Langkah 11 / 12', 'Kelopak lapis 1', '12 brick tersisa'],
    [24, 'Langkah 12 / 12', 'Tengah', '12 brick tersisa'],
  ])('after %i bricks: %s · %s · %s', (n, step, group, remaining) => {
    partialBuild(n);
    render(<StepPanel />);
    const panel = screen.getByRole('complementary', { name: 'Langkah' });
    expect(panel.textContent).toContain(step);
    expect(panel.textContent).toContain(group);
    expect(panel.textContent).toContain(remaining);
  });

  it('only in BUILD; complete flower shows Selesai', () => {
    S().setMode('VIEW');
    const { rerender } = render(<StepPanel />);
    expect(screen.queryByRole('complementary')).toBeNull();
    act(() => { S().setMode('BUILD'); });
    rerender(<StepPanel />);
    expect(screen.getByRole('complementary').textContent).toContain('Selesai');
  });
});

describe('TKT-003 AC-7: mode buttons and the derived completion overlay', () => {
  it('toolbar Lihat / Rakit switch mode (Bongkar enabled since TKT-005)', () => {
    render(<Toolbar name="Aster" mode="VIEW" />);
    fireEvent.click(screen.getByRole('button', { name: /Rakit/ }));
    expect(S().mode).toBe('BUILD');
    fireEvent.click(screen.getByRole('button', { name: /Lihat/ }));
    expect(S().mode).toBe('VIEW');
    expect((screen.getByRole('button', { name: /Bongkar/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('shown in BUILD when placed.size === bricks.length, not otherwise', () => {
    S().setMode('BUILD');
    const { rerender } = render(<CompletionOverlay />);
    expect(screen.getByRole('dialog', { name: 'Bunga selesai' })).toBeTruthy();
    act(() => { S().undo(); S().remove(['center-01']); });
    rerender(<CompletionOverlay />);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { S().undo(); S().setMode('VIEW'); });
    rerender(<CompletionOverlay />);
    expect(S().placed.size).toBe(36);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(S().mode).not.toBe('COMPLETE' as never);
  });

  it('Mulai rakit clears placed as ONE undoable command; Lihat goes to VIEW', () => {
    S().setMode('BUILD');
    render(<CompletionOverlay />);
    fireEvent.click(screen.getByRole('button', { name: 'Mulai rakit' }));
    expect(S().placed.size).toBe(0);
    expect(S().history).toHaveLength(1);
    act(() => { S().undo(); });
    expect(S().placed.size).toBe(36);
    fireEvent.click(screen.getByRole('button', { name: 'Lihat' }));
    expect(S().mode).toBe('VIEW');
  });

  it('hint bar shows key caps from the table for the current mode', () => {
    S().setMode('BUILD');
    const { rerender } = render(<HintBar />);
    const caps = () => [...document.querySelectorAll('footer kbd')].map((k) => k.textContent);
    expect(caps()).toEqual(expect.arrayContaining(['Space', '←', 'A', 'H', 'E', '?']));
    act(() => { S().setMode('VIEW'); });
    rerender(<HintBar />);
    expect(caps()).not.toContain('Space');
    expect(caps()).toEqual(expect.arrayContaining(['E', 'R', '?']));
  });
});

describe('TKT-006 AC-7: completion overlay offers Lihat, Bongkar and Bunga lain', () => {
  it('has the three actions (plus Mulai rakit)', () => {
    S().setMode('BUILD');
    render(<CompletionOverlay />);
    const dialog = screen.getByRole('dialog', { name: 'Bunga selesai' });
    expect(within(dialog).getAllByRole('button').map((b) => b.textContent)).toEqual(['Lihat', 'Bongkar', 'Bunga lain', 'Mulai rakit']);
  });

  it('Bunga lain opens the gallery', () => {
    S().setMode('BUILD');
    useBloom.setState({ galleryOpen: false });
    render(<CompletionOverlay />);
    fireEvent.click(screen.getByRole('button', { name: 'Bunga lain' }));
    expect(S().galleryOpen).toBe(true);
  });

  it('Lihat goes to VIEW; Bongkar to DISASSEMBLE removing everything as one undoable command', () => {
    S().setMode('BUILD');
    const { rerender } = render(<CompletionOverlay />);
    fireEvent.click(screen.getByRole('button', { name: 'Lihat' }));
    expect(S().mode).toBe('VIEW');
    act(() => S().setMode('BUILD'));
    rerender(<CompletionOverlay />);
    fireEvent.click(screen.getByRole('button', { name: 'Bongkar' }));
    expect(S().mode).toBe('DISASSEMBLE');
    expect(S().placed.size).toBe(0);
    expect(S().history).toHaveLength(1);
  });
});
