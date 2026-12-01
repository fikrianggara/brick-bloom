import { PARTS } from '../parts';
import type { PlacedBrick, Vec3 } from '../types';
import { PLATE_H } from '../units';
import { add, normalize, polar } from '../vec';
import { DOWN, HEAD_AXIS, NO_ROT, UP, draft, pad2 } from './common';
import type { FlowerParams } from './params';

/** Radius of the hub; petal `radius` is measured outward from the hub rim (see report / V07). */
export const HUB_RADIUS = PARTS['hub-2x2'].size.x / 2;
/** Downward component of the petal insert direction ("radially inward, slightly down"). */
const INSERT_DROP = 0.3;

export interface HeadDraft {
  hub: PlacedBrick;
  layers: PlacedBrick[][];
  center: PlacedBrick[];
}

const angleGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};

export function buildHead(p: FlowerParams, hubY: number): HeadDraft {
  const hub = draft({
    id: 'hub-01', partId: 'hub-2x2', color: p.head.hub.color,
    pos: { x: HEAD_AXIS.x, y: hubY, z: HEAD_AXIS.z }, rot: NO_ROT,
    dependsOn: [`stem-${pad2(p.stem.height)}`], insertDir: DOWN, explodeDir: UP, group: 'head',
  });
  const hubTop: Vec3 = { x: HEAD_AXIS.x, y: hubY + PARTS['hub-2x2'].size.y, z: HEAD_AXIS.z };

  const layers: PlacedBrick[][] = [];
  const angles: number[][] = [];
  p.head.layers.forEach((layer, li) => {
    const layerAngles: number[] = [];
    const bricks = Array.from({ length: layer.count }, (_, i) => {
      const angle = layer.phase + (i * 360) / layer.count;
      layerAngles.push(angle);
      const out = polar(1, angle);
      const deps = ['hub-01'];
      const prev = angles[li - 1];
      if (prev) {
        let best = 0;
        prev.forEach((a, j) => { if (angleGap(a, angle) < angleGap(prev[best]!, angle)) best = j; });
        deps.push(`petal-L${li}-${pad2(best + 1)}`);
      }
      return draft({
        id: `petal-L${li + 1}-${pad2(i + 1)}`, partId: layer.part, color: layer.color,
        pos: add(add(hubTop, polar(HUB_RADIUS + layer.radius, angle)), { x: 0, y: layer.yOffset * PLATE_H, z: 0 }),
        rot: { x: -layer.tilt, y: angle, z: 0 },
        dependsOn: deps,
        insertDir: normalize({ x: -out.x, y: -INSERT_DROP, z: -out.z }),
        explodeDir: out, explodeDist: 1.5 + 0.5 * li, group: 'head',
      });
    });
    angles.push(layerAngles);
    layers.push(bricks);
  });

  return { hub, layers, center: buildCenter(p, hubTop) };
}

/** A 1x1 center disc reaches this far (studs) beyond `rings` from the head axis. */
export const CENTER_DISC_SLACK = 0.25;

/**
 * Stud centers (integer x/z, TRD §2 grid) within `rings + CENTER_DISC_SLACK` of the head
 * axis, nearest first, then by angle. rings 1 → 4 (the hub's own studs), 2 → 16, 3 → 32.
 * Replaces the hexagonal "1 + 6k" layout, whose plates were off the stud grid (V06).
 */
export function centerDisc(rings: number): Array<{ x: number; z: number }> {
  const reach = rings + CENTER_DISC_SLACK;
  const out: Array<{ x: number; z: number; d: number; a: number }> = [];
  for (let x = Math.floor(HEAD_AXIS.x - reach); x <= Math.ceil(HEAD_AXIS.x + reach); x++) {
    for (let z = Math.floor(HEAD_AXIS.z - reach); z <= Math.ceil(HEAD_AXIS.z + reach); z++) {
      const d = Math.hypot(x - HEAD_AXIS.x, z - HEAD_AXIS.z);
      const a = (Math.atan2(x - HEAD_AXIS.x, z - HEAD_AXIS.z) * 180 / Math.PI + 360) % 360;
      if (d <= reach) out.push({ x, z, d, a });
    }
  }
  return out.sort((p, q) => p.d - q.d || p.a - q.a).map(({ x, z }) => ({ x, z }));
}

/** TRD §3 center rule: 2x2 → `rings` plates stacked; 1x1 → a grid disc of plates (centerDisc). */
function buildCenter(p: FlowerParams, hubTop: Vec3): PlacedBrick[] {
  const c = p.head.center;
  if (!c) return [];
  const spots: Vec3[] = [];
  if (c.part === 'round-plate-2x2') {
    for (let k = 0; k < c.rings; k++) spots.push(add(hubTop, { x: 0, y: k * PLATE_H, z: 0 }));
  } else {
    for (const s of centerDisc(c.rings)) spots.push({ x: s.x, y: hubTop.y, z: s.z });
  }
  return spots.map((pos, i) => draft({
    id: `center-${pad2(i + 1)}`, partId: c.part, color: c.color, pos, rot: NO_ROT,
    dependsOn: ['hub-01'], insertDir: DOWN, explodeDir: UP, group: 'center',
  }));
}
