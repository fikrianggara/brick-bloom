// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useBloom } from '../state/store';
import { SettingsPopover } from './SettingsPopover';
import { Toolbar } from './Toolbar';

const S = () => useBloom.getState();

beforeEach(() => {
  S().selectFlower('aster');
  useBloom.setState({ settings: { muted: false, reducedMotion: null }, settingsOpen: false, galleryOpen: false });
});
afterEach(cleanup);

describe('TKT-006 AC-4: mute shown in the toolbar', () => {
  it('the sound button shows the state and toggles mute', () => {
    render(<Toolbar name="Aster" mode="VIEW" />);
    const btn = screen.getByRole('button', { name: /Suara/ });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    expect(btn.textContent).toContain('M');
    expect(btn.textContent).toContain('Suara');
    fireEvent.click(btn);
    expect(S().settings.muted).toBe(true);
  });

  it('toolbar: Galeri button opens the gallery; settings button opens the popover', () => {
    render(<Toolbar name="Aster" mode="VIEW" />);
    fireEvent.click(screen.getByRole('button', { name: /Galeri/ }));
    expect(S().galleryOpen).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Pengaturan' }));
    expect(S().settingsOpen).toBe(true);
  });

  it('mode buttons are hidden while the gallery is open', () => {
    useBloom.setState({ galleryOpen: true });
    render(<Toolbar name="Aster" mode="VIEW" />);
    expect(screen.queryByRole('navigation', { name: 'Mode' })).toBeNull();
  });
});

describe('TKT-006 AC-4: settings popover (mute + reduced motion)', () => {
  it('hidden when closed', () => {
    render(<SettingsPopover />);
    expect(screen.queryByRole('dialog', { name: 'Pengaturan' })).toBeNull();
  });

  it('mute checkbox and reduced motion Ikuti sistem / Aktif / Nonaktif write settings', () => {
    useBloom.setState({ settingsOpen: true });
    render(<SettingsPopover />);
    const dialog = screen.getByRole('dialog', { name: 'Pengaturan' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /Bisukan suara/ }));
    expect(S().settings.muted).toBe(true);
    const radios = within(dialog).getAllByRole('radio') as HTMLInputElement[];
    expect(radios.map((r) => r.labels![0]!.textContent)).toEqual(['Ikuti sistem', 'Aktif', 'Nonaktif']);
    expect(radios[0]!.checked).toBe(true);
    fireEvent.click(radios[1]!);
    expect(S().settings.reducedMotion).toBe(true);
    fireEvent.click(radios[2]!);
    expect(S().settings.reducedMotion).toBe(false);
    fireEvent.click(radios[0]!);
    expect(S().settings.reducedMotion).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tutup' }));
    expect(S().settingsOpen).toBe(false);
  });
});
