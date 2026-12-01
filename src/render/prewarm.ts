import { Mesh, MeshBasicMaterial, Scene, type Camera, type Object3D } from 'three';
import type { Blueprint } from '../domain/types';
import { getGeometry } from './geometry/cache';
import { getMaterial } from './materials';

/**
 * TKT-006 polish c: shader programs compile on first use, which stalled the first frame of a
 * new kind of brick (notably the first fading/transparent brick). After a flower loads we
 * compile everything it can need once, off the interaction path (compileAsync).
 */

const overlay = new MeshBasicMaterial({ transparent: true, depthWrite: false });

/** Hidden-from-the-user scene: per (part, color) one opaque and one fading mesh, plus an overlay mesh. */
export function prewarmScene(bp: Blueprint): Scene {
  const scene = new Scene();
  const seen = new Set<string>();
  for (const b of bp.bricks) {
    const key = `${b.partId}|${b.color}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const geometry = getGeometry(b.partId);
    const base = getMaterial(b.color);
    const fade = base.clone();
    fade.transparent = true; // BrickMesh's per-mesh fade material has the same program
    for (const material of [base, fade]) {
      const m = new Mesh(geometry, material);
      m.castShadow = m.receiveShadow = true;
      m.userData.partId = b.partId;
      scene.add(m);
    }
  }
  scene.add(new Mesh(getGeometry('plate-1x1'), overlay)); // slot markers / ghost outline
  return scene;
}

export interface Compiler { compileAsync(scene: Object3D, camera: Camera, targetScene?: Scene | null): Promise<unknown> }

const done = new WeakSet<Blueprint>();

/** Compile `bp`'s programs with the live scene's lights. Resolves false if it could not. */
export async function prewarm(gl: Compiler, bp: Blueprint, camera: Camera, live: Scene): Promise<boolean> {
  if (done.has(bp)) return true;
  done.add(bp);
  try {
    const scene = prewarmScene(bp);
    // Same program variant as the live scene: its environment map (and fog) are part of the program key.
    scene.environment = live.environment;
    scene.fog = live.fog;
    await gl.compileAsync(scene, camera, live);
    return true;
  } catch {
    return false;
  }
}
