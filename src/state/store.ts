import { create } from 'zustand';
import { buildFlower } from '../domain/generator/buildFlower';
import { PRESETS } from '../domain/presets';
import type { Blueprint, FlowerId } from '../domain/types';
import { validateBlueprint } from '../domain/validate';

export type Mode = 'VIEW' | 'BUILD' | 'DISASSEMBLE';

export interface BloomState {
  flowerId: FlowerId | null;
  blueprint: Blueprint | null;
  placed: ReadonlySet<string>;
  mode: Mode;
  /** Explode factor 0 (assembled) .. 1 (fully exploded). */
  explode: number;
  /** Incremented to ask the camera rig to return to `cameraHome`. */
  cameraResetNonce: number;
  selectFlower(id: FlowerId): void;
  setExplode(f: number): void;
  toggleExplode(): void;
  resetCamera(): void;
}

const clamp01 = (f: number) => Math.min(1, Math.max(0, f));

/** Minimal store (TKT-002); BUILD/DISASSEMBLE commands arrive in TKT-003+. */
export const useBloom = create<BloomState>()((set, get) => ({
  flowerId: null,
  blueprint: null,
  placed: new Set(),
  mode: 'VIEW',
  explode: 0,
  cameraResetNonce: 0,
  selectFlower(id) {
    const params = PRESETS[id];
    if (!params) throw new Error(`Preset "${id}" belum tersedia`);
    const blueprint = buildFlower(params);
    const issues = validateBlueprint(blueprint);
    if (issues.length > 0) throw new Error(`Blueprint "${id}" tidak valid: ${issues.map((i) => i.code).join(', ')}`);
    // VIEW only for now: every brick is placed.
    set({ flowerId: id, blueprint, placed: new Set(blueprint.bricks.map((b) => b.id)), mode: 'VIEW', explode: 0 });
  },
  setExplode: (f) => set({ explode: clamp01(f) }),
  toggleExplode: () => set({ explode: get().explode >= 0.5 ? 0 : 1 }),
  resetCamera: () => set((s) => ({ cameraResetNonce: s.cameraResetNonce + 1 })),
}));
