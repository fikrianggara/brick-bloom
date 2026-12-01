import { brickExtent } from '../extent';
import { fingerprint } from '../fingerprint';
import type { Blueprint, PlacedBrick, Vec3 } from '../types';
import { add, normalize, scale } from '../vec';
import { buildHead } from './head';
import { buildLeaves } from './leaves';
import type { FlowerParams } from './params';
import { buildBase, buildStem, stemStep, stemY } from './stem';

/** Round to 1e-6 and drop -0 so output (and its fingerprint) is stable. */
const r6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
const clean = (v: Vec3): Vec3 => ({ x: r6(v.x), y: r6(v.y), z: r6(v.z) });

/** Params → Blueprint, deterministic (TRD §4.1). */
export function buildFlower(p: FlowerParams): Blueprint {
  const base = buildBase(p);
  base.step = 1;
  const stem = buildStem(p);
  stem.forEach((b, i) => { b.step = stemStep(i + 1); });
  const step = new Map<string, number>([base, ...stem].map((b) => [b.id, b.step]));

  const leaves = buildLeaves(p);
  for (const b of leaves) b.step = step.get(b.dependsOn[0]!)! + 1;

  const head = buildHead(p, stemY(p.stem.height + 1));
  let last = Math.max(base.step, ...stem.map((b) => b.step), ...leaves.map((b) => b.step));
  head.hub.step = ++last;
  for (const layer of head.layers) {
    last += 1;
    for (const b of layer) b.step = last;
  }
  last += 1;
  for (const b of head.center) b.step = last;

  const bricks = [base, ...stem, ...leaves, head.hub, ...head.layers.flat(), ...head.center]
    .sort((a, b) => a.step - b.step || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  // Graph depth (longest path from base); bricks are step-sorted so deps come first.
  const depth = new Map<string, number>();
  for (const b of bricks) depth.set(b.id, Math.max(-1, ...b.dependsOn.map((d) => depth.get(d)!)) + 1);

  const final: PlacedBrick[] = bricks.map((b) => ({
    ...b,
    pos: clean(b.pos),
    rot: clean(b.rot),
    insertDir: clean(b.insertDir),
    explodeDir: clean(b.explodeDir),
    explodeDist: r6(b.group === 'leaf' || (b.group === 'head' && b.id !== 'hub-01') ? b.explodeDist : 0.6 * depth.get(b.id)!),
  }));

  const bounds = boundsOf(final);
  return {
    schemaVersion: 1,
    flowerId: p.id,
    name: p.name,
    bricks: final,
    stepCount: final.at(-1)!.step,
    bounds,
    cameraHome: cameraFor(bounds),
    fingerprint: fingerprint(final),
  };
}

function boundsOf(bricks: PlacedBrick[]): Blueprint['bounds'] {
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const b of bricks) {
    const e = brickExtent(b);
    for (const k of ['x', 'y', 'z'] as const) {
      min[k] = Math.min(min[k], e.min[k]);
      max[k] = Math.max(max[k], e.max[k]);
    }
  }
  return { min: clean(min), max: clean(max) };
}

/** Frame the whole bounds from a 3/4 view about 30° above horizontal (petals not edge-on). */
function cameraFor({ min, max }: Blueprint['bounds']): Blueprint['cameraHome'] {
  const target = scale(add(min, max), 0.5);
  const radius = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2;
  const position = add(target, scale(normalize({ x: 1, y: 1, z: 1.4 }), radius * 2.2));
  return { position: clean(position), target: clean(target) };
}
