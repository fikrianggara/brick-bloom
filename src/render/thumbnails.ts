import {
  AmbientLight, DirectionalLight, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import type { ColorId, PartId } from '../domain/types';
import { getGeometry } from './geometry/cache';
import { getMaterial } from './materials';

/** Tray thumbnails (TRD §4.3): 96×96 per (part, color), rendered once into a render target → dataURL. */
export const THUMB_SIZE = 96;

/** Returns a dataURL, or null when it cannot render (no GL) — the UI then shows a color swatch. */
export type ThumbRenderer = (partId: PartId, color: ColorId) => string | null;

/** Memoizes a renderer per `(part, color)` key; failures are cached too. */
export function createThumbnailCache(render: ThumbRenderer): ThumbRenderer {
  const cache = new Map<string, string | null>();
  return (partId, color) => {
    const key = `${partId}|${color}`;
    if (!cache.has(key)) cache.set(key, render(partId, color));
    return cache.get(key)!;
  };
}

/** Render-target pixels are linear; the 2D canvas wants sRGB. */
export function linearToSrgb8(v: number): number {
  const c = v / 255;
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, s)) * 255);
}
const SRGB = Array.from({ length: 256 }, (_, i) => linearToSrgb8(i));

interface Gl { renderer: WebGLRenderer; target: WebGLRenderTarget; scene: Scene; camera: PerspectiveCamera }
let gl: Gl | null | undefined;

function setup(): Gl | null {
  try {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    const target = new WebGLRenderTarget(THUMB_SIZE, THUMB_SIZE, { samples: 4 });
    const scene = new Scene();
    scene.add(new AmbientLight(0xffffff, 0.9));
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 6, 4);
    scene.add(key);
    return { renderer, target, scene, camera: new PerspectiveCamera(30, 1, 0.01, 100) };
  } catch {
    return null;
  }
}

/** Default renderer: one shared offscreen WebGLRenderer, framed on the part's bounding sphere. */
export const renderThumbnailGL: ThumbRenderer = (partId, color) => {
  if (gl === undefined) gl = setup();
  if (!gl) return null;
  const { renderer, target, scene, camera } = gl;
  const geometry = getGeometry(partId);
  const mesh = new Mesh(geometry, getMaterial(color));
  scene.add(mesh);
  try {
    geometry.computeBoundingSphere();
    const { center, radius } = geometry.boundingSphere!;
    const dir = new Vector3(1, 1.2, 1.4).normalize();
    const dist = radius / Math.sin((camera.fov / 2) * Math.PI / 180) * 1.05;
    camera.position.copy(center).addScaledVector(dir, dist);
    camera.lookAt(center);
    camera.updateMatrixWorld();

    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    const px = new Uint8Array(THUMB_SIZE * THUMB_SIZE * 4);
    renderer.readRenderTargetPixels(target, 0, 0, THUMB_SIZE, THUMB_SIZE, px);
    renderer.setRenderTarget(null);

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = THUMB_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const img = ctx.createImageData(THUMB_SIZE, THUMB_SIZE);
    const row = THUMB_SIZE * 4;
    for (let y = 0; y < THUMB_SIZE; y++) {
      for (let i = 0; i < row; i += 4) {
        const src = (THUMB_SIZE - 1 - y) * row + i; // GL rows are bottom-up
        const dst = y * row + i;
        img.data[dst] = SRGB[px[src]!]!;
        img.data[dst + 1] = SRGB[px[src + 1]!]!;
        img.data[dst + 2] = SRGB[px[src + 2]!]!;
        img.data[dst + 3] = px[src + 3]!;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL();
  } catch {
    return null;
  } finally {
    scene.remove(mesh);
  }
};

/** App-wide cache used by the tray. */
export const thumbnail = createThumbnailCache(renderThumbnailGL);
