import type { PlacedBrick } from './types';

/** FNV-1a 32-bit over the UTF-8 bytes of `text`, as 8 lowercase hex chars. */
export function fnv1a32(text: string): string {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    h ^= byte;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Blueprint fingerprint — DBD §3.4. */
export function fingerprint(bricks: readonly PlacedBrick[]): string {
  return fnv1a32(JSON.stringify(bricks));
}
