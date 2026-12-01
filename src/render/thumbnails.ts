import {
  AmbientLight, DirectionalLight, Group, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer, WebGLRenderTarget, type Object3D,
} from 'three';
import type { Blueprint, ColorId, PartId } from '../domain/types';
import { applyView, CAMERA_FOV, computeCameraHome } from './camera';
import { getGeometry } from './geometry/cache';
import { getMaterial } from './materials';

/** Tray thumbnails (TRD §4.3): 96×96 per (part, color), rendered once into a render target → dataURL. */
export const THUMB_SIZE = 96;
/** Gallery thumbnails (TRD §4.3, TKT-006 AC-3): 320×320 per flower from cameraHome. */
export const GALLERY_THUMB_SIZE = 320;

/** Returns a dataURL, or null when it cannot render (no GL) — the UI then shows a color swatch. */
export type ThumbRenderer = (partId: PartId, color: ColorId) => string | null;
export type FlowerThumbRenderer = (bp: Blueprint) => string | null;

/** Memoizes a renderer per `(part, color)` key; failures are cached too. */
export function createThumbnailCache(render: ThumbRenderer): ThumbRenderer {
  const cache = new Map<string, string | null>();
  return (partId, color) => {
    const key = `${partId}|${color}`;
    if (!cache.has(key)) cache.set(key, render(partId, color));
    return cache.get(key)!;
  };
}

/** Memoizes a flower renderer per (flowerId, fingerprint): drawn once per session; failures cached too. */
export function createFlowerThumbnailCache(render: FlowerThumbRenderer): FlowerThumbRenderer {
  const cache = new Map<string, string | null>();
  return (bp) => {
    const key = `${bp.flowerId}|${bp.fingerprint}`;
    if (!cache.has(key)) cache.set(key, render(bp));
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

interface Gl { renderer: WebGLRenderer; targets: Map<number, WebGLRenderTarget>; scene: Scene }
let gl: Gl | null | undefined;

function setup(): Gl | null {
  try {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    const scene = new Scene();
    scene.add(new AmbientLight(0xffffff, 0.9));
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 6, 4);
    scene.add(key);
    return { renderer, targets: new Map(), scene };
  } catch {
    return null;
  }
}

/** Render `object` with `camera` into a size×size target and return it as a PNG dataURL (null on failure). */
function snapshot(object: Object3D, camera: PerspectiveCamera, size: number): string | null {
  if (gl === undefined) gl = setup();
  if (!gl) return null;
  const { renderer, targets, scene } = gl;
  let target = targets.get(size);
  if (!target) {
    target = new WebGLRenderTarget(size, size, { samples: 4 });
    targets.set(size, target);
  }
  scene.add(object);
  try {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    const px = new Uint8Array(size * size * 4);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, px);
    renderer.setRenderTarget(null);

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const img = ctx.createImageData(size, size);
    const row = size * 4;
    for (let y = 0; y < size; y++) {
      for (let i = 0; i < row; i += 4) {
        const src = (size - 1 - y) * row + i; // GL rows are bottom-up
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
    scene.remove(object);
  }
}

/** Default part renderer: one shared offscreen WebGLRenderer, framed on the part's bounding sphere. */
export const renderThumbnailGL: ThumbRenderer = (partId, color) => {
  const geometry = getGeometry(partId);
  geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere!;
  const camera = new PerspectiveCamera(30, 1, 0.01, 100);
  const dir = new Vector3(1, 1.2, 1.4).normalize();
  camera.position.copy(center).addScaledVector(dir, radius / Math.sin((camera.fov / 2) * Math.PI / 180) * 1.05);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  return snapshot(new Mesh(geometry, getMaterial(color)), camera, THUMB_SIZE);
};

const RAD = Math.PI / 180;

/** Default flower renderer: every brick at its assembled position, seen from cameraHome (square framing). */
export const renderFlowerThumbnailGL: FlowerThumbRenderer = (bp) => {
  const group = new Group();
  for (const b of bp.bricks) {
    const m = new Mesh(getGeometry(b.partId), getMaterial(b.color));
    m.position.set(b.pos.x, b.pos.y, b.pos.z);
    m.rotation.set(b.rot.x * RAD, b.rot.y * RAD, b.rot.z * RAD, 'YXZ');
    group.add(m);
  }
  const camera = new PerspectiveCamera(CAMERA_FOV, 1, 0.1, 500);
  applyView(camera, computeCameraHome(bp, 1, 0));
  return snapshot(group, camera, GALLERY_THUMB_SIZE);
};

/** App-wide caches used by the tray and the gallery. */
export const thumbnail = createThumbnailCache(renderThumbnailGL);
export const flowerThumbnail = createFlowerThumbnailCache(renderFlowerThumbnailGL);
