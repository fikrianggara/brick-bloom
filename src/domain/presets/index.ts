import type { FlowerParams } from '../generator/params';
import type { FlowerId } from '../types';
import { aster } from './aster';

// Tulip, Mawar, Matahari arrive in F6 (TKT-006).
export const PRESETS: Partial<Record<FlowerId, FlowerParams>> = { aster };
