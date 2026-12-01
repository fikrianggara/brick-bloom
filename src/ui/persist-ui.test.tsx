// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { topoOrder } from '../domain/graph';
import { progressKey } from '../persistence/storage';
import { useBloom } from '../state/store';
import { ResumeDialog } from './ResumeDialog';
import { Toast, TOAST_MS } from './Toast';

const S = () => useBloom.getState();
const KEY = progressKey('aster');

beforeEach(() => {
  S().selectFlower('aster');
  useBloom.setState({ toast: null });
});
// DBD §6: jsdom localStorage only, cleared after every test.
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

describe('TKT-005 AC-8: Lanjutkan / Mulai ulang dialog (FR-02)', () => {
  const offer = () => {
    const ids = topoOrder(S().blueprint!).slice(0, 5);
    act(() => S().offerResume({ placedIds: ids, explode: 0 }));
    return ids;
  };

  it('hidden without an offer', () => {
    render(<ResumeDialog />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the saved count; Lanjutkan restores the progress in BUILD', () => {
    render(<ResumeDialog />);
    const ids = offer();
    const dialog = screen.getByRole('dialog', { name: 'Lanjutkan progres' });
    expect(dialog.textContent).toContain('5 / 25');
    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }));
    expect([...S().placed]).toEqual(ids);
    expect(S().mode).toBe('BUILD');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Mulai ulang clears the saved progress and keeps the complete flower in VIEW', () => {
    localStorage.setItem(KEY, '{"saved":true}');
    render(<ResumeDialog />);
    offer();
    fireEvent.click(screen.getByRole('button', { name: 'Mulai ulang' }));
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(S().placed.size).toBe(25);
    expect(S().mode).toBe('VIEW');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('TKT-005 AC-6: Toast', () => {
  it('shows the store toast as a status and hides it after TOAST_MS', () => {
    vi.useFakeTimers();
    render(<Toast />);
    act(() => S().showToast('Progres tidak bisa disimpan'));
    expect(screen.getByRole('status').textContent).toContain('Progres tidak bisa disimpan');
    act(() => { vi.advanceTimersByTime(TOAST_MS); });
    expect(S().toast).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('Tutup dismisses it', () => {
    render(<Toast />);
    act(() => S().showToast('x'));
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(S().toast).toBeNull();
  });
});
