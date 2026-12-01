import type { FlowerParams } from '../generator/params';
import type { FlowerId } from '../types';
import { aster } from './aster';
import { mawar } from './mawar';
import { matahari } from './matahari';
import { tulip } from './tulip';

/** Gallery order (FR-01). */
export const FLOWER_IDS: readonly FlowerId[] = ['aster', 'tulip', 'mawar', 'matahari'];

export const PRESETS: Record<FlowerId, FlowerParams> = { aster, tulip, mawar, matahari };
