# TRD — Brick Bloom

> Technical Requirements Document · v0.1 · 2026-12-01 · Status: **Draft, menunggu review**
> Rujukan: [PRD](PRD.md) · [AFD](AFD.md) · [DBD](DBD.md) · [Arsitektur](SYSTEM_ARCHITECTURE.md)

## 1. Tech stack

Versi diambil dari npm registry pada 2026-12-01. Pin ulang saat scaffolding dan jalankan seluruh test sebelum menerima versi baru.

| Lapisan | Paket | Versi | Alasan |
|---|---|---|---|
| Bahasa | `typescript` | 7.0.2 | Strict mode. Jika ada plugin yang belum kompatibel dengan TS 7, turun ke 5.x terakhir dan catat |
| Bundler / dev server | `vite` | 8.4.0 | SPA statis, HMR |
| UI | `react`, `react-dom` | 19.3.1 | Panel, tray, galeri |
| 3D | `three` | 0.187.0 | Renderer WebGL2 |
| Binding 3D | `@react-three/fiber` | 9.8.2 | Scene deklaratif, cocok dengan React 19 |
| Helper 3D | `@react-three/drei` | 10.7.9 | `OrbitControls`, `Outlines`, `Environment`, `Html` |
| State | `zustand` | 5.1.0 | Store tunggal, bisa dipakai di luar React (animation director, shortcut) |
| Animasi | `gsap` | 3.15.1 | Timeline yang bisa di-`progress(1)` untuk interupsi |
| Unit test | `vitest` | 5.1.2 | Domain + state |
| E2E | `@playwright/test` | 1.65.1 | Chromium, Firefox, WebKit |

**Tidak dipakai di v1:** `three-mesh-bvh` (raycast ke ≤ 400 mesh sederhana cukup cepat tanpa BVH; tambahkan hanya jika NFR-01/06 gagal) dan backend apa pun.

## 2. Sistem satuan & konstanta

Satu unit world = jarak antar stud. Semua nilai stylized, bukan dimensi produk komersial.

```ts
// src/domain/units.ts
export const STUD = 1;            // lebar 1 stud (x/z)
export const PLATE_H = 0.4;       // tinggi plate
export const BRICK_H = 1.2;       // tinggi brick = 3 plate
export const STUD_H = 0.2;        // tinggi tonjolan stud
export const STUD_R = 0.3;        // radius stud
export const SEAM = 0.01;         // penyusutan per sisi untuk mencegah z-fighting
export const EPS = 1e-4;          // toleransi perbandingan float
```

**Invariant grid:** origin part adalah pusat alasnya, dan pusat stud selalu berada di koordinat bilangan bulat. Untuk part `placement: 'grid'` dengan lebar efektif `w` (setelah rotasi Y), `pos.x − (w − 1) / 2` harus bilangan bulat; begitu juga untuk sumbu z. Contoh: `plate-1x1` di `x = 3`, `plate-2x2` di `x = 3.5`. `pos.y` harus kelipatan `PLATE_H`. `rot.y` harus kelipatan 90°, `rot.x = rot.z = 0`.

## 3. Kontrak data (canonical schemas)

```ts
// src/domain/types.ts
export type Vec3 = { x: number; y: number; z: number };
export type ColorId =
  | 'white' | 'yellow' | 'orange' | 'red' | 'pink' | 'magenta'
  | 'lavender' | 'leaf-green' | 'dark-green' | 'brown' | 'terracotta';

export type PartId =
  | 'plate-1x1' | 'plate-1x2' | 'plate-2x2' | 'plate-4x4'
  | 'brick-1x1' | 'brick-2x2'
  | 'round-plate-1x1' | 'round-plate-2x2' | 'round-brick-1x1' | 'round-brick-2x2'
  | 'hub-2x2'                      // round brick 2x2 dengan titik tempel radial untuk kelopak
  | 'leaf-2x3' | 'leaf-1x4'
  | 'petal-1x2' | 'petal-2x3' | 'petal-cup-2x2';

export interface PartDef {
  id: PartId;
  label: string;                   // nama tampilan (Bahasa Indonesia)
  kind: 'structural' | 'organic';
  size: Vec3;                      // bounding box lokal, satuan world
  studs: Array<{ x: number; z: number }>;   // posisi stud di permukaan atas, lokal
  placement: 'grid' | 'free';      // structural = grid; organic = free (boleh rotasi x/z)
}

export interface PlacedBrick {
  id: string;                      // stabil & deterministik, mis. "stem-07", "petal-L1-03"
  partId: PartId;
  color: ColorId;
  pos: Vec3;                       // pusat part, world
  rot: Vec3;                       // derajat, urutan Euler 'YXZ'
  step: number;                    // 1-based
  dependsOn: string[];             // id brick penopang
  insertDir: Vec3;                 // unit vector arah masuk saat dipasang (default {0,-1,0})
  explodeDir: Vec3;                // unit vector untuk exploded view
  explodeDist: number;             // jarak explode pada faktor 1.0
  group: 'base' | 'stem' | 'leaf' | 'head' | 'center';
}

export interface Blueprint {
  schemaVersion: 1;
  flowerId: FlowerId;
  name: string;
  bricks: PlacedBrick[];           // terurut (step, id)
  stepCount: number;
  bounds: { min: Vec3; max: Vec3 };
  cameraHome: { position: Vec3; target: Vec3 };
  fingerprint: string;             // FNV-1a 32-bit dari bricks; lihat DBD §5
}

export type FlowerId = 'aster' | 'tulip' | 'mawar' | 'matahari';
```

Parameter generator:

```ts
// src/domain/generator/params.ts
export interface FlowerParams {
  id: FlowerId;
  name: string;
  base: { part: 'plate-4x4' | 'round-plate-2x2'; color: ColorId };
  stem: { height: number /* jumlah round-brick-1x1 */; color: ColorId };
  leaves: Array<{ atStemIndex: number; side: 0 | 90 | 180 | 270; part: 'leaf-2x3' | 'leaf-1x4'; color: ColorId; tilt: number }>;
  head: {
    hub: { color: ColorId };
    layers: Array<{
      count: number;               // jumlah kelopak di lapisan ini
      part: 'petal-1x2' | 'petal-2x3' | 'petal-cup-2x2';
      color: ColorId;
      radius: number;              // jarak pangkal kelopak dari sumbu batang
      tilt: number;                // derajat dari horizontal (0 = datar, 90 = tegak)
      phase: number;               // derajat offset rotasi lapisan
      yOffset: number;             // dalam satuan PLATE_H relatif ke atas hub
    }>;
    center?: { part: 'round-plate-1x1' | 'round-plate-2x2'; color: ColorId; rings: number };
  };
}
```

Aturan `center`: untuk `round-plate-2x2`, `rings = n` berarti `n` plate ditumpuk di atas hub. Untuk `round-plate-1x1`, terdapat 1 plate di tengah ditambah `6k` plate pada cincin ke-k (k = 1..n).

### 3.1 Nilai awal preset

Ini nilai awal yang akan di-tune saat review visual (F6). Validator V07 akan menolak kombinasi yang membuat kelopak bertabrakan.

| Preset | Base | Batang | Daun `(atStemIndex, side, part, tilt)` | Hub | Lapisan kelopak `(count, part, color, radius, tilt, phase, yOffset)` | Center | Total brick |
|---|---|---|---|---|---|---|---|
| `aster` | `plate-4x4` terakota | 8 × dark-green | (2, 0, leaf-1x4, 30), (5, 180, leaf-1x4, 30) | yellow | (12, petal-1x2, white, 1.0, 10, 0, 0) | round-plate-2x2 yellow, 1 | 25 |
| `tulip` | `plate-4x4` terakota | 10 × leaf-green | (1, 90, leaf-2x3, 70), (1, 270, leaf-2x3, 70) | magenta | (3, petal-cup-2x2, magenta, 0.6, 80, 0, 1), (3, petal-cup-2x2, magenta, 0.8, 75, 60, 0) | — | 20 |
| `mawar` | `plate-4x4` terakota | 9 × dark-green | (3, 0, leaf-2x3, 35), (6, 180, leaf-2x3, 35) | red | (3, petal-1x2, red, 0.4, 80, 0, 2), (5, petal-2x3, red, 0.8, 65, 36, 1), (7, petal-2x3, red, 1.2, 45, 0, 0), (9, petal-2x3, red, 1.6, 25, 20, 0) | — | 37 |
| `matahari` | `plate-4x4` terakota | 12 × leaf-green | (3, 0, leaf-2x3, 20), (6, 180, leaf-2x3, 20), (9, 90, leaf-2x3, 20) | brown | (14, petal-1x2, yellow, 1.4, 15, 0, 0), (14, petal-1x2, orange, 1.6, 5, 12.86, 0) | round-plate-1x1 brown, 2 | 64 |

Warna daun mengikuti warna batang kecuali disebut lain. Total brick dihitung dari aturan generator di atas dan dikunci oleh snapshot test. Semua preset jauh di bawah batas 400 (NFR-02), sehingga ada ruang untuk bunga yang lebih detail tanpa mengubah arsitektur.

## 4. Subsistem

### 4.1 Domain (`src/domain`, TypeScript murni, tanpa import three/React)

| Modul | Tanggung jawab | Kontrak |
|---|---|---|
| `parts.ts` | Katalog `PartDef` | `PARTS: Record<PartId, PartDef>` |
| `generator/buildFlower.ts` | Params → Blueprint, deterministik | `buildFlower(p: FlowerParams): Blueprint` |
| `generator/stem.ts`, `leaves.ts`, `head.ts` | Sub-generator per kelompok | masing-masing mengembalikan `PlacedBrick[]` tanpa `step` final |
| `graph.ts` | Operasi graph | `topoOrder(bp)`, `dependents(bp, id)`, `isRemovable(bp, placed, id)`, `activeStep(bp, placed)`, `isClosed(bp, placed)` |
| `validate.ts` | Validasi blueprint | `validateBlueprint(bp): ValidationIssue[]` |
| `explode.ts` | Posisi explode | `explodedPos(b: PlacedBrick, f: number): Vec3` |
| `presets/*.ts` | 4 `FlowerParams` | data murni |

**Algoritma generator (urutan langkah):**

1. Step 1: `base`.
2. Step 2..k: batang, `round-brick-1x1` ditumpuk dari bawah. Satu brick per langkah sampai 3 brick, lalu dikelompokkan 3 brick per langkah agar langkah tidak terlalu banyak. `dependsOn` = brick tepat di bawahnya.
3. Daun: masuk ke langkah yang sama dengan segmen batang tempat daun menempel, ditambah 1. `dependsOn` = segmen batang itu. `insertDir` = arah horizontal ke batang.
4. `hub-2x2` di puncak batang: satu langkah sendiri.
5. Kelopak: **satu lapisan = satu langkah**, dari lapisan dalam ke luar. Posisi kelopak ke-i: `angle = phase + i * 360 / count`, `pos = hubTop + polar(radius, angle) + yOffset * PLATE_H`, `rot = { y: angle, x: -tilt }`. `dependsOn` = hub, ditambah kelopak di lapisan sebelumnya pada sudut terdekat (supaya bongkar dimulai dari luar). `insertDir` = arah radial ke dalam dan sedikit ke bawah.
6. Center: langkah terakhir. `dependsOn` = hub.
7. `explodeDir`: batang dan base vertikal (`{0,1,0}`, `explodeDist = 0.6 × kedalaman graph`); daun dan kelopak radial ke luar (`explodeDist = 1.5 + 0.5 × indeks lapisan`).
8. ID dibentuk dari kelompok dan indeks (`stem-03`, `petal-L2-05`), sehingga snapshot stabil.

**Aturan validator (semua harus lolos agar preset boleh dimuat):**

| Kode | Aturan |
|---|---|
| `V01` | Semua `partId` ada di katalog, semua `color` valid |
| `V02` | ID unik |
| `V03` | `dependsOn` hanya merujuk ID yang ada; graph asiklik |
| `V04` | `step(b) > step(d)` untuk setiap dependensi `d` milik `b` |
| `V05` | Hanya brick step 1 yang boleh punya `dependsOn` kosong |
| `V06` | Part `grid` memenuhi invariant grid (§2) |
| `V07` | Tidak ada tabrakan AABB antar part `grid` (dengan toleransi `SEAM`). Part `free` dicek dengan bounding sphere, toleransi 15% radius (stylized) |
| `V08` | Jumlah brick ≤ 400 (NFR-02) |
| `V09` | `insertDir` dan `explodeDir` unit vector (`|len−1| < EPS`) |

### 4.2 State (`src/state`)

Store zustand tunggal. State logis adalah sumber kebenaran; render dan animasi hanya membacanya.

```ts
export type Mode = 'VIEW' | 'BUILD' | 'DISASSEMBLE';

export interface AppState {
  flowerId: FlowerId | null;
  blueprint: Blueprint | null;
  placed: ReadonlySet<string>;     // invariant: selalu dependency-closed
  mode: Mode;
  explode: number;                 // 0..1
  history: Command[];              // undo stack
  future: Command[];               // redo stack
  autoplay: boolean;
  drag: DragState | null;
  settings: { muted: boolean; reducedMotion: boolean };
}

export type Command =
  | { type: 'place'; ids: string[] }
  | { type: 'remove'; ids: string[] };

export type DragState = {
  partId: PartId; color: ColorId;
  candidateIds: string[];          // slot langkah aktif yang cocok part+warna
  snappedId: string | null;
};
```

Aksi store (semuanya murni dan bisa diuji tanpa three):
`selectFlower(id)`, `setMode(m)`, `place(ids)`, `remove(ids)`, `undo()`, `redo()`, `placeNext()`, `completeStep()`, `removeAll()`, `setExplode(f)`, `beginDrag(partId, color)`, `updateSnap(id|null)`, `endDrag()`.

Setiap aksi yang mengubah `placed` **menolak** hasil yang melanggar `isClosed` dan tidak melakukan apa-apa (no-op). Tidak ada exception di jalur UI.

### 4.3 Render (`src/render`)

- **Geometri prosedural**, dibuat sekali per `PartId` lalu di-cache:
  - Structural: `BoxGeometry`/`CylinderGeometry` (body) + `CylinderGeometry(STUD_R, STUD_R, STUD_H, 16)` per stud, digabung dengan `mergeGeometries`, dikecilkan `SEAM` per sisi.
  - Organic: `ExtrudeGeometry` dari `Shape` daun/kelopak (`depth 0.15`, `bevelSize 0.04`), dengan 1 stud di pangkal.
- **Material**: satu `MeshStandardMaterial` per `ColorId` (`roughness 0.35`, `metalness 0`), dipakai bersama.
- **Mesh**: satu `<mesh>` per brick dengan geometri dan material bersama. Dengan ≤ 400 brick, jumlah draw call ini diperkirakan masih aman. `InstancedMesh` baru diterapkan jika NFR-01 gagal saat diukur.
- **Visibilitas**: brick di `placed` dirender pada posisi final (+explode). Brick yang belum dipasang tidak dirender di scene, kecuali sebagai slot marker (wireframe transparan, opacity 0.15) untuk langkah aktif di mode BUILD.
- **Pencahayaan**: `Environment preset="studio"` + satu `DirectionalLight` dengan shadow map 2048, `ContactShadows` di bawah base.
- **Thumbnail tray/galeri**: dirender sekali saat load menggunakan `WebGLRenderTarget`, lalu dikonversi ke `dataURL` dan di-cache di memori. Ukurannya 96×96 per (part, warna) untuk tray dan 320×320 per bunga utuh dari `cameraHome` untuk galeri.

### 4.4 Interaksi (`src/interaction`)

**Snap berbasis layar (`snap.ts`):**

```ts
// Diberikan kursor (px) dan kandidat slot, kembalikan slot terdekat dalam radius.
export function pickSlot(
  cursor: { x: number; y: number },
  candidates: Array<{ id: string; screen: { x: number; y: number }; depth: number }>,
  radiusPx: number,
): string | null; // jarak terdekat menang; jika selisih < 4px, depth terkecil (paling dekat kamera) menang
```

- `radiusPx = clamp(0.6 × proyeksi lebar 1 stud di layar, 24, 64)`.
- Proyeksi slot dihitung ulang setiap frame selama drag (kamera bisa berubah oleh auto-rotate hint).
- Saat tidak menempel, ghost berada di bidang horizontal setinggi slot kandidat terdekat, mengikuti raycast kursor ke bidang itu.

**Shortcut (`shortcuts.ts`)** — satu tabel, juga dipakai untuk overlay `?`:

| Tombol | Aksi | Mode |
|---|---|---|
| `1` / `2` / `3` | VIEW / BUILD / DISASSEMBLE | semua |
| `Space`, `→` | `placeNext()` | BUILD |
| `Shift+Space` | `completeStep()` | BUILD |
| `Backspace`, `←`, `Ctrl/Cmd+Z` | `undo()` | BUILD, DISASSEMBLE |
| `Ctrl/Cmd+Shift+Z` | `redo()` | BUILD, DISASSEMBLE |
| `A` | toggle autoplay | BUILD |
| `D` | `removeAll()` | DISASSEMBLE, VIEW |
| `E` | toggle explode 0 ↔ 1 | semua |
| `H` | hint | BUILD |
| `R` | reset kamera | semua |
| `G` | galeri | semua |
| `M` | mute | semua |
| `Esc` | batalkan drag / hentikan autoplay / tutup overlay | semua |
| `?` | overlay shortcut | semua |

Shortcut diabaikan jika fokus ada di `input`/`textarea`. Auto-repeat `keydown` diabaikan, kecuali untuk `Space`/`→`, yang dibatasi maksimal 1 aksi per 120 ms.

### 4.5 Animasi (`src/animation/director.ts`)

Director berlangganan ke perubahan `placed` di store dan membuat timeline GSAP untuk selisihnya.

| Animasi | Durasi | Easing | Lintasan |
|---|---|---|---|
| Pasang (shortcut/autoplay) | 300 ms terbang + 150 ms duduk | `power2.out` lalu `back.out(2)` | Dari titik spawn di atas-depan kamera → titik `slot − insertDir × 1.5` → slot |
| Pasang (drop drag) | 150 ms | `back.out(2)` | Dari posisi ghost → slot |
| Lepas | 350 ms | `power2.in` | Slot → `slot − insertDir × 1.5` → keluar layar ke arah tray, fade out |
| Batal drop | 200 ms | `power2.out` | Ghost → titik tray, fade out |
| Autoplay / bongkar semua | stagger 120 ms antar brick | — | Per brick seperti di atas |
| Explode | 400 ms | `power3.inOut` | Interpolasi faktor |
| Reduced motion | ≤ 120 ms | `none` | Fade di tempat, tanpa lintasan |

**Kebijakan interupsi:** aksi baru memanggil `timeline.progress(1)` pada timeline aktif (fast-forward) sebelum timeline baru dibuat. Posisi visual tidak pernah tertinggal dari state logis lebih dari satu timeline.

### 4.6 Persistensi (`src/persistence/storage.ts`)

Lihat [DBD](DBD.md) §3. Ditulis dengan debounce 300 ms (memenuhi FR-42 ≤ 500 ms). Data rusak atau tidak dikenal diabaikan dan dihapus, lalu app mulai bersih (tidak crash).

## 5. API

Tidak ada API jaringan di v1. Semua blueprint dibuat di klien dari preset. "API" sistem ini adalah kontrak modul di §3–§4 dan hook test berikut:

```ts
// Hanya ada bila import.meta.env.MODE === 'test' (build e2e)
window.__bb = {
  state: () => useStore.getState(),
  slotScreen: (id: string) => ({ x, y }),   // proyeksi slot ke layar untuk drag Playwright
  idle: () => Promise<void>,                // resolve saat tidak ada timeline aktif
};
```

## 6. Build & bundle invariants

- `vite build` menghasilkan SPA statis di `dist/`, base path `./` agar bisa di-host di subpath.
- `three` diimpor per modul (`three/examples/jsm/utils/BufferGeometryUtils.js`), bukan namespace penuh, agar tree-shaking efektif.
- Lapisan `src/domain` dilarang mengimpor `three`, `react`, atau `gsap`; dijaga dengan rule ESLint `no-restricted-imports`.
- Dev server: port **5190** (`strictPort: true`), preview: **4190**. Port 3000 sudah terpakai di mesin dev.
- Hook `window.__bb` dibuang dari build produksi (dead-code elimination via `import.meta.env`).

## 7. Strategi test (TDD)

| Lapisan | Alat | Yang diuji |
|---|---|---|
| Domain | Vitest | Generator deterministik (snapshot per preset), validator V01–V09 (satu test negatif per aturan), `graph.ts` (topo, closure, `activeStep`, `isRemovable`), `explodedPos`, `pickSlot` |
| State | Vitest | Setiap aksi store termasuk no-op saat melanggar closure; undo/redo; autoplay berhenti saat selesai |
| Komponen | Vitest + `@testing-library/react` (`.test.tsx`) | Tray (jumlah sisa, disabled), overlay shortcut dari tabel yang sama |
| E2E | Playwright | Pilih bunga → autoplay sampai selesai; pasang 3 brick via `Space`; drag satu brick ke `slotScreen(id)`; mode DISASSEMBLE menolak brick penopang; reload mempertahankan progres |
