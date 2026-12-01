import type { ColorDef, ColorId } from './types';

// Palette — DBD §3.2 (stylized, not commercial product colors).
export const COLORS: Record<ColorId, ColorDef> = {
  white: { id: 'white', hex: '#F4F4F0', label: 'Putih' },
  yellow: { id: 'yellow', hex: '#F5C518', label: 'Kuning' },
  orange: { id: 'orange', hex: '#F08A24', label: 'Oranye' },
  red: { id: 'red', hex: '#C8202F', label: 'Merah' },
  pink: { id: 'pink', hex: '#F2A7C3', label: 'Merah muda' },
  magenta: { id: 'magenta', hex: '#C2185B', label: 'Magenta' },
  lavender: { id: 'lavender', hex: '#B39DDB', label: 'Lavender' },
  'leaf-green': { id: 'leaf-green', hex: '#5BAA3A', label: 'Hijau daun' },
  'dark-green': { id: 'dark-green', hex: '#2E6B30', label: 'Hijau tua' },
  brown: { id: 'brown', hex: '#6D4C35', label: 'Cokelat' },
  terracotta: { id: 'terracotta', hex: '#B5563A', label: 'Terakota' },
};

export const COLOR_IDS = Object.keys(COLORS) as ColorId[];
