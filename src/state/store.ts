import { create } from 'zustand';
import { buildFlower } from '../domain/generator/buildFlower';
import { isClosed } from '../domain/graph';
import { PRESETS } from '../domain/presets';
import type { Blueprint, ColorId, FlowerId, PartId, Vec3 } from '../domain/types';
import { validateBlueprint } from '../domain/validate';
import { activeStepPlaceable, dragCandidates, nextTarget, order } from './selectors';

export type Mode = 'VIEW' | 'BUILD' | 'DISASSEMBLE';

/** Undoable change of `placed` (TRD §4.2). */
export type Command =
  | { type: 'place'; ids: string[] }
  | { type: 'remove'; ids: string[] };

/** Drag from the tray (TRD §4.2). */
export interface DragState {
  partId: PartId;
  color: ColorId;
  /** Active-step slots matching part + color. */
  candidateIds: string[];
  snappedId: string | null;
}

/** Origin hint for the director: this placement came from a drop at `from` (short seat, TRD §4.5). */
export interface DropOrigin { id: string; from: Vec3 }

/** Saved progress offered on flower selection (FR-02). */
export interface ResumeOffer { placedIds: string[]; explode: number }

/** DBD §3.6: `reducedMotion: null` follows prefers-reduced-motion; true/false override it. */
export interface Settings { muted: boolean; reducedMotion: boolean | null }

export const HISTORY_CAP = 200;
/** How long `H` marks the next target (FR-27). */
export const HINT_MS = 1500;

export interface BloomState {
  flowerId: FlowerId | null;
  blueprint: Blueprint | null;
  /** Invariant: always dependency-closed. */
  placed: ReadonlySet<string>;
  mode: Mode;
  /** Explode factor 0 (assembled) .. 1 (fully exploded). */
  explode: number;
  history: Command[];
  future: Command[];
  autoplay: boolean;
  settings: Settings;
  /** Pending "Lanjutkan / Mulai ulang" choice; null when none. */
  resumeOffer: ResumeOffer | null;
  /** One transient message; `seq` changes on every show. */
  toast: { text: string; seq: number } | null;
  /** Shortcut overlay (`?`) open. */
  helpOpen: boolean;
  /** Gallery (AFD §6.1 GALLERY) shown over the app; the app starts here. */
  galleryOpen: boolean;
  /** Settings popover (⚙) open. */
  settingsOpen: boolean;
  /** Brick id highlighted by `H`, cleared after HINT_MS. */
  hintId: string | null;
  /** Incremented to ask the camera rig to return to `cameraHome`. */
  cameraResetNonce: number;
  drag: DragState | null;
  /** Set together with `placed` by a successful drop. */
  lastDrop: DropOrigin | null;
  selectFlower(id: FlowerId): void;
  offerResume(o: ResumeOffer): void;
  /** Apply the offer: placed + explode restored, BUILD, empty history. */
  resume(): void;
  dismissResume(): void;
  setSettings(patch: Partial<Settings>): void;
  showToast(text: string): void;
  dismissToast(): void;
  setMode(m: Mode): void;
  place(ids: string[]): void;
  remove(ids: string[]): void;
  removeAll(): void;
  placeNext(): void;
  completeStep(): void;
  undo(): void;
  redo(): void;
  setAutoplay(on: boolean): void;
  setHelpOpen(open: boolean): void;
  /** G (FR-03): stops autoplay/drag; the director finishes running animations. */
  openGallery(): void;
  /** Back to the loaded flower; no-op without one. */
  closeGallery(): void;
  setSettingsOpen(open: boolean): void;
  toggleMute(): void;
  showHint(): void;
  setExplode(f: number): void;
  toggleExplode(): void;
  resetCamera(): void;
  /** Starts a drag only in BUILD and when the part has candidates (AC-3). */
  beginDrag(partId: PartId, color: ColorId): void;
  updateSnap(id: string | null): void;
  /** Drop: place the snapped slot as one command; unsnapped ⇒ no state change besides ending the drag. */
  endDrag(ghostPos: Vec3): void;
  cancelDrag(): void;
}

const clamp01 = (f: number) => Math.min(1, Math.max(0, f));

/** Result of applying `cmd` to `placed`, or null if it changes nothing or breaks closure. */
function apply(bp: Blueprint, placed: ReadonlySet<string>, cmd: Command): Set<string> | null {
  const next = new Set(placed);
  for (const id of cmd.ids) {
    if (cmd.type === 'place') next.add(id);
    else next.delete(id);
  }
  if (next.size === placed.size) return null;
  if (!isClosed(bp, next)) {
    if (import.meta.env.DEV) console.warn(`[store] ${cmd.type} ditolak: hasil tidak dependency-closed`, cmd.ids);
    return null;
  }
  return next;
}

const invert = (c: Command): Command => ({ type: c.type === 'place' ? 'remove' : 'place', ids: c.ids });

export const useBloom = create<BloomState>()((set, get) => {
  let hintSeq = 0;
  /** Run a new user command: closure-guarded, recorded (cap 200), redo cleared. */
  const run = (type: Command['type'], ids: string[], extra: Partial<BloomState> = {}) => {
    const { blueprint, placed, history } = get();
    if (!blueprint) return;
    // Record only ids that actually change: topo order for place, reverse for remove.
    const want = new Set(ids);
    const changed = order(blueprint).filter((id) => want.has(id) && placed.has(id) === (type === 'remove'));
    const cmd: Command = { type, ids: type === 'remove' ? changed.reverse() : changed };
    const next = apply(blueprint, placed, cmd);
    if (!next) return;
    set({ ...extra, placed: next, history: [...history, cmd].slice(-HISTORY_CAP), future: [] });
  };

  return {
    flowerId: null,
    blueprint: null,
    placed: new Set(),
    mode: 'VIEW',
    explode: 0,
    history: [],
    future: [],
    autoplay: false,
    settings: { muted: false, reducedMotion: null },
    resumeOffer: null,
    toast: null,
    helpOpen: false,
    galleryOpen: true,
    settingsOpen: false,
    hintId: null,
    cameraResetNonce: 0,
    drag: null,
    lastDrop: null,
    selectFlower(id) {
      const params = PRESETS[id];
      if (!params) throw new Error(`Preset "${id}" belum tersedia`);
      const blueprint = buildFlower(params);
      const issues = validateBlueprint(blueprint);
      if (issues.length > 0) throw new Error(`Blueprint "${id}" tidak valid: ${issues.map((i) => i.code).join(', ')}`);
      // Opens complete in VIEW; BUILD then starts from the completion overlay ("Mulai rakit").
      set({
        flowerId: id, blueprint, placed: new Set(blueprint.bricks.map((b) => b.id)), mode: 'VIEW', explode: 0,
        history: [], future: [], autoplay: false, hintId: null, drag: null, lastDrop: null, resumeOffer: null,
        galleryOpen: false,
      });
    },
    offerResume: (resumeOffer) => set({ resumeOffer }),
    resume() {
      const { blueprint, resumeOffer } = get();
      if (!blueprint || !resumeOffer) return;
      const placed = new Set(resumeOffer.placedIds);
      if (!isClosed(blueprint, placed)) {
        set({ resumeOffer: null });
        return;
      }
      set({
        placed, explode: clamp01(resumeOffer.explode), mode: 'BUILD', resumeOffer: null,
        history: [], future: [], autoplay: false, hintId: null, drag: null, lastDrop: null,
      });
    },
    dismissResume: () => set({ resumeOffer: null }),
    setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    showToast: (text) => set((s) => ({ toast: { text, seq: (s.toast?.seq ?? 0) + 1 } })),
    dismissToast: () => set({ toast: null }),
    setMode: (mode) => set((s) => ({ mode, autoplay: mode === 'BUILD' && s.autoplay, drag: mode === 'BUILD' ? s.drag : null })),
    place: (ids) => run('place', ids),
    remove: (ids) => run('remove', ids),
    removeAll: () => run('remove', [...get().placed]),
    placeNext() {
      const { blueprint, placed } = get();
      const id = blueprint && nextTarget(blueprint, placed);
      if (id) run('place', [id]);
    },
    completeStep() {
      const { blueprint, placed } = get();
      if (blueprint) run('place', activeStepPlaceable(blueprint, placed));
    },
    undo() {
      const { blueprint, placed, history, future } = get();
      const cmd = history.at(-1);
      const next = blueprint && cmd && apply(blueprint, placed, invert(cmd));
      if (next) set({ placed: next, history: history.slice(0, -1), future: [...future, cmd!], autoplay: false });
    },
    redo() {
      const { blueprint, placed, history, future } = get();
      const cmd = future.at(-1);
      const next = blueprint && cmd && apply(blueprint, placed, cmd);
      if (next) set({ placed: next, history: [...history, cmd!].slice(-HISTORY_CAP), future: future.slice(0, -1), autoplay: false });
    },
    setAutoplay: (on) => set({ autoplay: on }),
    setHelpOpen: (helpOpen) => set({ helpOpen }),
    openGallery: () => set({ galleryOpen: true, autoplay: false, drag: null, helpOpen: false, settingsOpen: false, hintId: null }),
    closeGallery: () => { if (get().blueprint) set({ galleryOpen: false }); },
    setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
    toggleMute: () => set((s) => ({ settings: { ...s.settings, muted: !s.settings.muted } })),
    showHint() {
      const { blueprint, placed } = get();
      const id = blueprint && nextTarget(blueprint, placed);
      if (!id) return;
      const seq = ++hintSeq;
      set({ hintId: id });
      setTimeout(() => { if (seq === hintSeq) set({ hintId: null }); }, HINT_MS);
    },
    setExplode: (f) => set({ explode: clamp01(f) }),
    toggleExplode: () => set({ explode: get().explode >= 0.5 ? 0 : 1 }),
    resetCamera: () => set((s) => ({ cameraResetNonce: s.cameraResetNonce + 1 })),
    beginDrag(partId, color) {
      const { blueprint, placed, mode } = get();
      if (!blueprint || mode !== 'BUILD') return;
      const candidateIds = dragCandidates(blueprint, placed, partId, color);
      if (candidateIds.length > 0) set({ drag: { partId, color, candidateIds, snappedId: null } });
    },
    updateSnap(id) {
      const { drag } = get();
      if (!drag || drag.snappedId === id || (id !== null && !drag.candidateIds.includes(id))) return;
      set({ drag: { ...drag, snappedId: id } });
    },
    endDrag(ghostPos) {
      const id = get().drag?.snappedId;
      if (id) run('place', [id], { drag: null, lastDrop: { id, from: ghostPos } });
      if (get().drag) set({ drag: null });
    },
    cancelDrag: () => { if (get().drag) set({ drag: null }); },
  };
});
