# System Architecture — Brick Bloom

> v0.1 · 2026-12-01 · Status: **Draft, menunggu review**
> Rujukan: [PRD](PRD.md) · [TRD](TRD.md) · [AFD](AFD.md) · [DBD](DBD.md) · [BSD](BSD.md)

## 1. Topologi fisik

```mermaid
flowchart LR
  subgraph Host["Static host"]
    D["dist/ index.html, assets/*.js"]
  end
  subgraph Browser["Browser user (desktop, WebGL2)"]
    APP[Brick Bloom SPA]
    LS[(localStorage)]
    GPU[GPU via WebGL2]
  end
  D -->|HTTPS GET sekali| APP
  APP <--> LS
  APP --> GPU
```

Setelah bundle dimuat, tidak ada request jaringan lagi. Semua komputasi (generator, validasi, render) berjalan di klien.

## 2. Topologi logis

```mermaid
flowchart TB
  subgraph UI["ui/ (React DOM)"]
    GAL[Gallery]
    TB[Toolbar]
    SP[StepPanel]
    TR[Tray]
    HO[HelpOverlay]
  end
  subgraph R3F["render/ (R3F Canvas)"]
    SC[Scene]
    BM[BrickMesh x N]
    GH[Ghost]
    SM[SlotMarkers]
    CAM[CameraRig + OrbitControls]
  end
  subgraph INT["interaction/"]
    DC[dragController]
    SN[snap.pickSlot]
    SK[shortcuts]
  end
  AD[animation/director]
  ST[(state/store zustand)]
  subgraph DOM["domain/ (TS murni)"]
    PR[presets] --> GEN[generator.buildFlower]
    GEN --> VAL[validate]
    GEN --> GRF[graph]
    EXP[explode]
  end
  PS[persistence/storage]

  GAL & TB & SK & DC -->|commands| ST
  ST --> UI
  ST --> R3F
  ST --> AD
  AD -->|transform per frame| BM
  DC --> SN
  ST --> GEN
  ST --> GRF
  ST --> PS
  BM --> EXP
```

**Aturan dependensi (diperiksa ESLint):**

| Lapisan | Boleh mengimpor | Dilarang mengimpor |
|---|---|---|
| `domain/` | `domain/` saja | `three`, `react`, `gsap`, `zustand`, lapisan lain |
| `state/` | `domain/`, `zustand` | `three`, `react`, `render/`, `ui/` |
| `persistence/` | `domain/` | `three`, `react`, `render/`, `ui/` |
| `animation/` | `state/`, `domain/`, `gsap`, `three` | `ui/` |
| `interaction/` | `state/`, `domain/`, `three` | `ui/` |
| `render/` | semua kecuali `ui/` | `ui/` |
| `ui/` | semua kecuali `render/` internals | — |

## 3. Struktur folder

```
brick-bloom/
├── docs/                    # suite dokumen ini
├── src/
│   ├── domain/
│   │   ├── types.ts  units.ts  parts.ts  colors.ts
│   │   ├── graph.ts  validate.ts  explode.ts  fingerprint.ts
│   │   ├── generator/  buildFlower.ts  stem.ts  leaves.ts  head.ts  params.ts
│   │   └── presets/    aster.ts  tulip.ts  mawar.ts  matahari.ts  index.ts
│   ├── state/          store.ts  commands.ts  selectors.ts
│   ├── persistence/    storage.ts  migrate.ts
│   ├── render/
│   │   ├── geometry/   structural.ts  organic.ts  cache.ts
│   │   ├── materials.ts  Scene.tsx  BrickMesh.tsx  Ghost.tsx  SlotMarkers.tsx  CameraRig.tsx
│   │   └── thumbnails.ts
│   ├── interaction/    dragController.ts  snap.ts  shortcuts.ts
│   ├── animation/      director.ts  tweens.ts
│   ├── audio/          click.ts        # WebAudio sintetis
│   ├── ui/             Gallery.tsx  Toolbar.tsx  StepPanel.tsx  Tray.tsx  HelpOverlay.tsx  Toast.tsx
│   ├── test-hooks.ts                   # window.__bb, hanya mode test
│   ├── App.tsx  main.tsx
├── tests/e2e/          *.spec.ts
├── index.html  vite.config.ts  vitest.config.ts  playwright.config.ts  eslint.config.js
```

## 4. Port & lingkungan

| Lingkungan | Perintah | Port | Catatan |
|---|---|---|---|
| Dev | `npm run dev` | **5190** | `strictPort: true`. Port 3000 sudah terpakai di mesin dev |
| Preview build | `npm run preview` | **4190** | Dipakai Playwright (`webServer`) |
| Unit test | `npm test` | — | Vitest + jsdom |
| E2E | `npm run e2e` | 4190 | Build dengan `--mode test` agar `window.__bb` tersedia |
| Produksi | `npm run build` | — | Output `dist/`, base `./` |

Untuk menghentikan server, targetkan port atau PID spesifik (`lsof -ti :5190 | xargs kill`), jangan `pkill node`.

## 5. Pipeline render per frame

1. `useFrame` membaca state store (tanpa re-render React untuk perubahan transform).
2. Director memperbarui `position`/`quaternion` mesh yang sedang dianimasikan.
3. Untuk mesh yang tidak dianimasikan: `pos = explodedPos(brick, explode)`, ditulis hanya saat `explode` berubah.
4. Selama drag, `dragController` memproyeksikan kandidat slot (`Vector3.project(camera)`) dan memanggil `pickSlot`.
5. Render dengan `frameloop="demand"` di luar animasi/drag/orbit untuk menghemat baterai; `invalidate()` dipanggil saat state atau kamera berubah.

## 6. Design system

UI chrome tenang ala developer console (Linear/Raycast); warna cerah hanya milik bunga.

| Token | Nilai | Pemakaian |
|---|---|---|
| `--bg` | `#0E0F11` | Latar app & canvas clear color |
| `--panel` | `#16181C` | Toolbar, step panel, tray |
| `--border` | `#262A30` | Garis 1px antar panel, tanpa bayangan |
| `--text` | `#E6E8EB` | Teks utama — kontras 14.5:1 terhadap `--panel` |
| `--muted` | `#8A9099` | Label sekunder, hint bar — 5.5:1 |
| `--accent` | `#7C9CFF` | Fokus, mode aktif, outline slot valid — 6.8:1 |
| `--warn` | `#F0A35E` | Outline brick bisa-dilepas di DISASSEMBLE — 8.6:1 |

Rasio kontras dihitung dengan rumus WCAG 2.x relative luminance. Semua token teks memenuhi NFR-09 (≥ 4.5:1).
| Font | `Inter` / `ui-sans-serif`; `JetBrains Mono` / `ui-monospace` untuk keycap | |
| Radius | 6px panel, 4px keycap | |
| Keycap | `<kbd>` monospace 11px, border `--border` | Semua hint shortcut ditampilkan sebagai keycap |

Aturan anti "AI slop": tanpa gradient dekoratif, glassmorphism, emoji di UI, maupun ilustrasi stok. Hierarki dibentuk dengan spasi dan tipografi.

## 7. Model keamanan

Permukaan serangan kecil: tidak ada backend, auth, atau input teks bebas yang dirender sebagai HTML.

| Kontrol | Implementasi |
|---|---|
| CSP | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'` (via meta tag atau header host) |
| Data dari `localStorage` | Diperlakukan sebagai input tak tepercaya: di-parse dan divalidasi sebelum dipakai (DBD §5) |
| Dependensi | `npm audit` di CI; lockfile wajib di-commit |
| Hook test | `window.__bb` dibuang dari build produksi; diverifikasi dengan `grep` pada `dist/` di CI |

## 8. Gerbang kualitas (sebelum merge ke `main`)

| Gerbang | Perintah | Syarat |
|---|---|---|
| Typecheck | `npm run typecheck` | 0 error |
| Lint + aturan lapisan | `npm run lint` | 0 error |
| Unit | `npm test -- --coverage` | 100% lulus; `src/domain` ≥ 90% line coverage |
| Validator preset | bagian dari unit test | 4/4 preset tanpa issue |
| E2E | `npm run e2e` | 100% lulus di chromium; firefox & webkit smoke lulus |
| Bundle | `npm run build` + visualizer | JS awal ≤ 450 KB gzip |
| Produksi bersih | `! grep -r "__bb" dist/` | tidak ada hook test |

Belum ada hasil test, karena kode belum ditulis.

## 9. Urutan implementasi

Mengikuti fase di [BSD §2](BSD.md#2-unit-economics). Setiap fase adalah satu tiket dengan branch sendiri dan dikerjakan berurutan:

1. **F1** Fondasi domain + preset Aster (TDD: test generator/validator/graph dulu)
2. **F2** Render & mode VIEW
3. **F3** BUILD via shortcut, animasi, undo/redo, autoplay
4. **F4** Drag-and-drop terpandu
5. **F5** DISASSEMBLE + persistensi
6. **F6** Tulip, Mawar, Matahari + polish + review visual
