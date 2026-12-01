// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useBloom } from '../state/store';
import { CompletionOverlay } from './CompletionOverlay';
import { HelpOverlay } from './HelpOverlay';
import { HoverTooltip } from './HoverTooltip';
import { Toolbar } from './Toolbar';

const S = () => useBloom.getState();
const brick = (id: string) => S().blueprint!.bricks.find((b) => b.id === id)!;

beforeEach(() => S().selectFlower('aster'));
afterEach(cleanup);

describe('TKT-005 AC-1: DISASSEMBLE UI', () => {
  it('toolbar Bongkar switches to DISASSEMBLE', () => {
    render(<Toolbar name="Aster" mode="VIEW" />);
    fireEvent.click(screen.getByRole('button', { name: /Bongkar/ }));
    expect(S().mode).toBe('DISASSEMBLE');
  });

  it('hovering a supporting brick shows "Lepas dulu brick di atasnya"; a removable one shows its label', () => {
    S().setMode('DISASSEMBLE');
    const { rerender } = render(<HoverTooltip hover={{ brick: brick('hub-01'), x: 0, y: 0 }} />);
    expect(screen.getByRole('tooltip').textContent).toBe('Lepas dulu brick di atasnya');
    rerender(<HoverTooltip hover={{ brick: brick('petal-L1-01'), x: 0, y: 0 }} />);
    expect(screen.getByRole('tooltip').textContent).toContain('Langkah');
  });

  it('the blocked tooltip turns into the normal one outside DISASSEMBLE', () => {
    S().setMode('DISASSEMBLE');
    render(<HoverTooltip hover={{ brick: brick('hub-01'), x: 0, y: 0 }} />);
    act(() => S().setMode('VIEW'));
    expect(screen.getByRole('tooltip').textContent).toContain('Hub');
  });

  it('no tooltip for a brick that was just removed', () => {
    S().setMode('DISASSEMBLE');
    render(<HoverTooltip hover={{ brick: brick('petal-L1-01'), x: 0, y: 0 }} />);
    act(() => { S().remove(['petal-L1-01']); });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('TKT-005 AC-2: Bongkar semua', () => {
  // TKT-006 AC-7: the overlay button is labelled "Bongkar" now (same behavior).
  it('completion overlay "Bongkar" goes to DISASSEMBLE and removes all as one command', () => {
    S().setMode('BUILD');
    render(<CompletionOverlay />);
    fireEvent.click(screen.getByRole('button', { name: 'Bongkar' }));
    expect(S().mode).toBe('DISASSEMBLE');
    expect(S().placed.size).toBe(0);
    expect(S().history).toHaveLength(1);
    act(() => S().undo());
    expect(S().placed.size).toBe(36);
  });

  it('? overlay lists the D row', () => {
    useBloom.setState({ helpOpen: true });
    render(<HelpOverlay />);
    expect(screen.getByText('Bongkar semua')).toBeTruthy();
    act(() => useBloom.setState({ helpOpen: false }));
  });
});
