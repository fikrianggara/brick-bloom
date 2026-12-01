// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { buildFlower } from './domain/generator/buildFlower';
import { topoOrder } from './domain/graph';
import { aster } from './domain/presets/aster';
import { useBloom } from './state/store';
import { HoverTooltip } from './ui/HoverTooltip';

const canvasProps = vi.hoisted(() => ({ last: null as Record<string, unknown> | null }));
vi.mock('@react-three/fiber', async (orig) => ({
  ...(await orig<typeof import('@react-three/fiber')>()),
  Canvas: (props: Record<string, unknown>) => {
    canvasProps.last = props;
    return <div data-testid="r3f-canvas" />;
  },
}));

function mockWebGL2(available: boolean) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    ((id: string) => (id === 'webgl2' && available ? ({} as WebGL2RenderingContext) : null)) as never,
  );
}

beforeEach(() => {
  canvasProps.last = null;
  useBloom.setState({
    flowerId: null, blueprint: null, placed: new Set(), explode: 0, mode: 'VIEW', resumeOffer: null, toast: null,
    galleryOpen: true, helpOpen: false, settingsOpen: false,
  });
});

/** TKT-006: the app starts in the gallery; pick a flower by its card. */
const pick = (name: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name},`) }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear(); // DBD §6: jsdom storage only
});

describe('TKT-002 AC-7: WebGL2 fallback', () => {
  it('renders the static fallback instead of the canvas when getContext("webgl2") is null', () => {
    mockWebGL2(false);
    render(<App />);
    expect(screen.getByRole('heading', { name: /WebGL2/ })).toBeTruthy();
    expect(screen.getByText(/Chrome/)).toBeTruthy();
    expect(screen.queryByTestId('r3f-canvas')).toBeNull();
    expect(canvasProps.last).toBeNull();
  });

  it('renders the canvas when WebGL2 is available', () => {
    mockWebGL2(true);
    render(<App />);
    expect(screen.getByTestId('r3f-canvas')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /WebGL2/ })).toBeNull();
  });
});

describe('TKT-002 AC-8: Canvas uses frameloop="demand"', () => {
  it('passes frameloop demand to the R3F Canvas', () => {
    mockWebGL2(true);
    render(<App />);
    expect(canvasProps.last?.frameloop).toBe('demand');
  });
});

describe('TKT-002 AC-4: explode slider and E key', () => {
  // TKT-006 (intentional change): no auto-selected Aster any more — the gallery comes first.
  it('TKT-006 AC-2: starts in the gallery; picking Aster loads it and shows its name', () => {
    mockWebGL2(true);
    render(<App />);
    expect(screen.getByRole('dialog', { name: 'Galeri bunga' })).toBeTruthy();
    expect(useBloom.getState().flowerId).toBeNull();
    pick('Aster');
    expect(useBloom.getState().flowerId).toBe('aster');
    expect(screen.queryByRole('dialog', { name: 'Galeri bunga' })).toBeNull();
    expect(screen.getByText('Aster')).toBeTruthy();
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'g' })); });
    expect(screen.getByRole('dialog', { name: 'Galeri bunga' })).toBeTruthy();
  });

  it('slider spans 0..1 and writes explode to the store', () => {
    mockWebGL2(true);
    render(<App />);
    pick('Aster');
    const slider = screen.getByRole('slider', { name: /Explode/ }) as HTMLInputElement;
    expect(slider.min).toBe('0');
    expect(slider.max).toBe('1');
    fireEvent.change(slider, { target: { value: '0.4' } });
    expect(useBloom.getState().explode).toBeCloseTo(0.4);
    fireEvent.change(slider, { target: { value: '1' } });
    expect(useBloom.getState().explode).toBe(1);
  });

  it('pressing E on the window toggles explode 0 <-> 1 and updates the slider', () => {
    mockWebGL2(true);
    render(<App />);
    pick('Aster');
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' })); });
    expect(useBloom.getState().explode).toBe(1);
    expect((screen.getByRole('slider', { name: /Explode/ }) as HTMLInputElement).value).toBe('1');
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' })); });
    expect(useBloom.getState().explode).toBe(0);
  });
});

describe('TKT-002 AC-6: hover tooltip', () => {
  it('shows part label, color label and Langkah n for the hovered brick', () => {
    useBloom.getState().selectFlower('aster'); // tooltips are for placed bricks only (TKT-005)
    const brick = buildFlower(aster).bricks.find((b) => b.id === 'hub-01')!;
    render(<HoverTooltip hover={{ brick, x: 10, y: 20 }} />);
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toContain('Hub kelopak 2×2');
    expect(tip.textContent).toContain('Kuning');
    expect(tip.textContent).toContain(`Langkah ${brick.step}`);
  });

  it('renders nothing without a hovered brick', () => {
    render(<HoverTooltip hover={null} />);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('TKT-003 AC-8: ? opens the shortcut overlay inside the app', () => {
  it('? toggles the dialog; 2 shows the step panel and the completion overlay', () => {
    mockWebGL2(true);
    render(<App />);
    pick('Aster');
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' })); });
    expect(screen.getByRole('dialog', { name: 'Daftar shortcut' })).toBeTruthy();
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(screen.queryByRole('dialog', { name: 'Daftar shortcut' })).toBeNull();
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '2' })); });
    expect(screen.getByRole('complementary', { name: 'Langkah' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Bunga selesai' })).toBeTruthy();
  });
});

// TKT-006 (intentional change): the dialog now appears when the flower is picked in the gallery.
describe('TKT-005 AC-8: saved progress asks Lanjutkan / Mulai ulang when the flower is picked', () => {
  const bp = buildFlower(aster);
  const seed = (over: Record<string, unknown> = {}) => localStorage.setItem('brickbloom:v1:progress:aster', JSON.stringify({
    flowerId: 'aster', fingerprint: bp.fingerprint, placedIds: topoOrder(bp).slice(0, 5), explode: 0,
    updatedAt: '2026-12-01T07:00:00.000Z', ...over,
  }));

  it('dialog on pick; Lanjutkan restores 5 bricks in BUILD', () => {
    seed();
    mockWebGL2(true);
    render(<App />);
    expect(screen.getByRole('button', { name: /^Aster,.*14%/ })).toBeTruthy();
    pick('Aster');
    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }));
    expect(useBloom.getState().placed.size).toBe(5);
    expect(useBloom.getState().mode).toBe('BUILD');
  });

  it('no dialog without saved progress', () => {
    mockWebGL2(true);
    render(<App />);
    pick('Aster');
    expect(screen.queryByRole('dialog', { name: 'Lanjutkan progres' })).toBeNull();
  });

  it('fingerprint mismatch shows the adjustment toast', () => {
    seed({ fingerprint: 'old' });
    mockWebGL2(true);
    render(<App />);
    pick('Aster');
    expect(screen.getByRole('status').textContent).toContain('Bunga ini diperbarui; sebagian progres disesuaikan');
    expect(screen.getByRole('dialog', { name: 'Lanjutkan progres' })).toBeTruthy();
  });
});
