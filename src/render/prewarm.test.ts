import { Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Scene, Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { buildFlower } from '../domain/generator/buildFlower';
import { PRESETS } from '../domain/presets';
import { getGeometry } from './geometry/cache';
import { getMaterial } from './materials';
import { prewarm, prewarmScene } from './prewarm';

const meshes = (s: Scene) => s.children.filter((o): o is Mesh => o instanceof Mesh);

describe('TKT-006 polish c: prewarm compiles every program a flower will need', () => {
  const bp = buildFlower(PRESETS.matahari);
  const combos = new Set(bp.bricks.map((b) => `${b.partId}|${b.color}`));

  it('one opaque and one fading (transparent) mesh per (part, color), plus basic overlay materials', () => {
    const scene = prewarmScene(bp);
    const standard = meshes(scene).filter((m) => m.material instanceof MeshStandardMaterial);
    expect(standard).toHaveLength(combos.size * 2);
    const opaque = standard.filter((m) => !(m.material as MeshStandardMaterial).transparent);
    expect(new Set(opaque.map((m) => m.material))).toEqual(new Set([...combos].map((k) => getMaterial(k.split('|')[1] as never))));
    for (const m of opaque) expect(m.geometry).toBe(getGeometry(m.userData.partId as never));
    expect(standard.filter((m) => (m.material as MeshStandardMaterial).transparent)).toHaveLength(combos.size);
    expect(meshes(scene).some((m) => m.material instanceof MeshBasicMaterial && (m.material as MeshBasicMaterial).transparent)).toBe(true);
    expect(meshes(scene).every((m) => m.visible)).toBe(true);
  });

  it('compiles asynchronously against the live scene lights, once per blueprint, and swallows failures', async () => {
    const compileAsync = vi.fn(() => Promise.resolve(new Scene()));
    const gl = { compileAsync };
    const camera = new PerspectiveCamera();
    const live = new Scene();
    await prewarm(gl, bp, camera, live);
    await prewarm(gl, bp, camera, live);
    expect(compileAsync).toHaveBeenCalledTimes(1);
    expect((compileAsync.mock.calls[0] as unknown[])[2]).toBe(live);
    // the live environment map is part of the program variant
    const withEnv = new Scene();
    withEnv.environment = new Texture();
    await prewarm(gl, buildFlower(PRESETS.mawar), camera, withEnv);
    expect(((compileAsync.mock.calls[1] as unknown[])[0] as Scene).environment).toBe(withEnv.environment);
    const failing = { compileAsync: vi.fn(() => Promise.reject(new Error('no GL'))) };
    await expect(prewarm(failing, buildFlower(PRESETS.tulip), camera, live)).resolves.toBe(false);
  });
});

describe('TKT-006 polish c: the canvas asks for the shadow type three actually uses', () => {
  it("shadows: 'percentage' (PCF) so prewarmed programs match the rendered ones", async () => {
    const { CANVAS_PROPS } = await import('./Stage');
    expect(CANVAS_PROPS.shadows).toBe('percentage');
  });
});
