import { isClosed, topoOrder } from '../domain/graph';
import type { Blueprint, FlowerId } from '../domain/types';

/** localStorage persistence (DBD §3.5–§5, TRD §4.6). Imports domain/ only. */

export const PROGRESS_PREFIX = 'brickbloom:v1:progress:';
export const SETTINGS_KEY = 'brickbloom:v1:settings';
export const progressKey = (id: FlowerId) => `${PROGRESS_PREFIX}${id}`;

/** Stored record (DBD §3.5). */
export interface Progress {
  flowerId: FlowerId;
  fingerprint: string;
  placedIds: string[];
  explode: number;
  updatedAt: string;
}

export interface LoadedProgress {
  /** Dependency-closed, in topoOrder. */
  placedIds: string[];
  explode: number;
  /** Fingerprint mismatch: ids were adjusted, tell the user (DBD §5). */
  notice: boolean;
}

/** DBD §3.6. `reducedMotion: null` follows prefers-reduced-motion. */
export interface Settings { muted: boolean; reducedMotion: boolean | null }
export const DEFAULT_SETTINGS: Settings = { muted: false, reducedMotion: null };

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Accessing `localStorage` itself can throw when storage is blocked. */
function store(): StorageLike | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function read(key: string): string | null {
  try {
    return store()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** False when storage is full or blocked (AFD §7). */
function write(key: string, value: unknown): boolean {
  try {
    const s = store();
    if (!s) return false;
    s.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function remove(key: string): void {
  try {
    store()?.removeItem(key);
  } catch {
    // blocked storage: nothing to clean up
  }
}

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Shape check of untrusted data; ids are checked against the blueprint separately. */
function isProgress(v: unknown, flowerId: FlowerId): v is Progress {
  return isObject(v)
    && v.flowerId === flowerId
    && typeof v.fingerprint === 'string'
    && Array.isArray(v.placedIds) && v.placedIds.every((id) => typeof id === 'string')
    && typeof v.explode === 'number' && v.explode >= 0 && v.explode <= 1
    && typeof v.updatedAt === 'string' && !Number.isNaN(Date.parse(v.updatedAt));
}

/** Largest dependency-closed subset of `ids` (DBD §5), in topoOrder. */
function largestClosed(bp: Blueprint, ids: ReadonlySet<string>): string[] {
  const deps = new Map(bp.bricks.map((b) => [b.id, b.dependsOn]));
  const kept = new Set<string>();
  for (const id of topoOrder(bp)) {
    if (ids.has(id) && deps.get(id)!.every((d) => kept.has(d))) kept.add(id);
  }
  return [...kept];
}

export function saveProgress(bp: Blueprint, placed: ReadonlySet<string>, explode: number, now = new Date()): boolean {
  const record: Progress = {
    flowerId: bp.flowerId,
    fingerprint: bp.fingerprint,
    placedIds: topoOrder(bp).filter((id) => placed.has(id)),
    explode,
    updatedAt: now.toISOString(),
  };
  return write(progressKey(bp.flowerId), record);
}

/**
 * Same fingerprint ⇒ restored as is (must be valid and closed).
 * Different fingerprint ⇒ largest closed subset of still-existing ids + notice.
 * Missing ⇒ null. Corrupt ⇒ key deleted, null (start clean).
 */
export function loadProgress(bp: Blueprint): LoadedProgress | null {
  const key = progressKey(bp.flowerId);
  const raw = read(key);
  if (raw === null) return null;
  const v = parse(raw);
  if (!isProgress(v, bp.flowerId)) {
    remove(key);
    return null;
  }
  const ids = new Set(v.placedIds);
  if (v.fingerprint !== bp.fingerprint) {
    return { placedIds: largestClosed(bp, ids), explode: v.explode, notice: true };
  }
  if (!isClosed(bp, ids)) {
    remove(key);
    return null;
  }
  return { placedIds: topoOrder(bp).filter((id) => ids.has(id)), explode: v.explode, notice: false };
}

export function clearProgress(flowerId: FlowerId): void {
  remove(progressKey(flowerId));
}

export function loadSettings(): Settings {
  const raw = read(SETTINGS_KEY);
  if (raw === null) return { ...DEFAULT_SETTINGS };
  const v = parse(raw);
  if (isObject(v) && typeof v.muted === 'boolean' && (v.reducedMotion === null || typeof v.reducedMotion === 'boolean')) {
    return { muted: v.muted, reducedMotion: v.reducedMotion };
  }
  remove(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(s: Settings): boolean {
  return write(SETTINGS_KEY, { muted: s.muted, reducedMotion: s.reducedMotion });
}
