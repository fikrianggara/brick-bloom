import { isRemovable } from '../domain/graph';
import { useBloom } from '../state/store';

/** Tooltip for a brick that still supports others (FR-31). */
export const BLOCKED_TIP = 'Lepas dulu brick di atasnya';

export type Removability = 'removable' | 'blocked';

/** DISASSEMBLE hover state of a brick; null outside DISASSEMBLE or when the brick is not placed (AFD §5). */
export function removability(id: string): Removability | null {
  const { blueprint, placed, mode } = useBloom.getState();
  if (!blueprint || mode !== 'DISASSEMBLE' || !placed.has(id)) return null;
  return isRemovable(blueprint, placed, id) ? 'removable' : 'blocked';
}

/** Click on a brick: in DISASSEMBLE a removable one is removed (one command); anything else is ignored (FR-30). */
export function clickBrick(id: string): boolean {
  if (removability(id) !== 'removable') return false;
  useBloom.getState().remove([id]);
  return true;
}
