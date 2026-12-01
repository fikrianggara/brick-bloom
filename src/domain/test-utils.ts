// Test-only helpers (excluded from coverage). Not imported by production code.
import type { Blueprint, PlacedBrick } from './types';

export function mkBrick(id: string, step: number, dependsOn: string[] = [], extra: Partial<PlacedBrick> = {}): PlacedBrick {
  return {
    id,
    partId: 'round-brick-1x1',
    color: 'dark-green',
    pos: { x: 0, y: 0.4 * step, z: 0 },
    rot: { x: 0, y: 0, z: 0 },
    step,
    dependsOn,
    insertDir: { x: 0, y: -1, z: 0 },
    explodeDir: { x: 0, y: 1, z: 0 },
    explodeDist: 0,
    group: 'stem',
    ...extra,
  };
}

export function mkBlueprint(bricks: PlacedBrick[]): Blueprint {
  return {
    schemaVersion: 1,
    flowerId: 'aster',
    name: 'Test',
    bricks,
    stepCount: Math.max(0, ...bricks.map((b) => b.step)),
    bounds: { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } },
    cameraHome: { position: { x: 5, y: 5, z: 5 }, target: { x: 0, y: 0, z: 0 } },
    fingerprint: '00000000',
  };
}
