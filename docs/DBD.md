# DBD — Brick Bloom

> Database & Data Model Design · v0.1 · 2026-12-01 · Status: **Disinkronkan dengan implementasi v0.1**
> Rujukan: [TRD §3](TRD.md#3-kontrak-data-canonical-schemas)

## 1. Topologi penyimpanan

Brick Bloom **tidak memakai database server**. Datanya tersebar di tiga tingkat:

| Tingkat | Isi | Lokasi | Mutabilitas | Umur |
|---|---|---|---|---|
| T1 · Deklaratif (kode) | Katalog part, palet warna, preset `FlowerParams` | `src/domain/parts.ts`, `colors.ts`, `presets/*.ts` | Read-only saat runtime | Sesuai versi rilis |
| T2 · Turunan (memori) | `Blueprint` hasil `buildFlower`, cache geometri & thumbnail, history undo/redo | Store zustand + cache modul | Dibuat ulang tiap load | Satu sesi tab |
| T3 · Persisten klien | Progres per bunga, pengaturan | `localStorage` | Read/write | Sampai dihapus user/browser |

Konsekuensinya, blueprint **tidak pernah disimpan**. Yang disimpan hanya ID brick yang terpasang, sehingga perubahan generator tidak membuat data lama menyimpang diam-diam (lihat §5).

## 2. ERD

```mermaid
erDiagram
  PART_DEF ||--o{ PLACED_BRICK : "dipakai oleh"
  COLOR ||--o{ PLACED_BRICK : "mewarnai"
  FLOWER_PRESET ||--|| BLUEPRINT : "menghasilkan"
  BLUEPRINT ||--|{ PLACED_BRICK : "berisi"
  PLACED_BRICK ||--o{ DEPENDENCY : "bergantung pada"
  PLACED_BRICK ||--o{ DEPENDENCY : "menopang"
  FLOWER_PRESET ||--o| PROGRESS : "punya progres"
  PROGRESS }o--o{ PLACED_BRICK : "mencatat terpasang"

  PART_DEF {
    string id PK
    string label
    string kind
    float size_x
    float size_y
    float size_z
    string placement
  }
  COLOR {
    string id PK
    string hex
    string label
  }
  FLOWER_PRESET {
    string id PK
    string name
    json params
  }
  BLUEPRINT {
    int schemaVersion
    string flowerId FK
    string name
    int stepCount
    string fingerprint
  }
  PLACED_BRICK {
    string id PK
    string partId FK
    string color FK
    json pos
    json rot
    int step
    json insertDir
    json explodeDir
    float explodeDist
    string group
  }
  DEPENDENCY {
    string brickId FK
    string dependsOnId FK
  }
  PROGRESS {
    string flowerId PK
    string fingerprint
    json placedIds
    float explode
    string updatedAt
  }
```

`DEPENDENCY` adalah representasi relasional dari `PlacedBrick.dependsOn[]`. Di kode, ia tetap berupa array.

## 3. Kamus data

### 3.1 `PartDef` (T1)

| Field | Tipe | Constraint | Keterangan |
|---|---|---|---|
| `id` | `PartId` | unik, kebab-case | Contoh: `round-brick-1x1` |
| `label` | string | 1–40 char | Nama tampilan Bahasa Indonesia, mis. "Bata bulat 1×1" |
| `kind` | `'structural' \| 'organic'` | wajib | Menentukan builder geometri |
| `size` | `Vec3` | > 0 | Bounding box lokal, satuan world |
| `studs` | `{x,z}[]` | boleh kosong | Posisi stud di permukaan atas, untuk geometri |
| `placement` | `'grid' \| 'free'` | `structural → grid`, `organic → free` | Dipakai validator V06/V07 |

Katalog v1 (16 part): `plate-1x1`, `plate-1x2`, `plate-2x2`, `plate-4x4`, `brick-1x1`, `brick-2x2`, `round-plate-1x1`, `round-plate-2x2`, `round-brick-1x1`, `round-brick-2x2`, `hub-2x2`, `leaf-2x3`, `leaf-1x4`, `petal-1x2`, `petal-2x3`, `petal-cup-2x2`.

### 3.2 `Color` (T1)

| `id` | `hex` | Label |
|---|---|---|
| `white` | `#F4F4F0` | Putih |
| `yellow` | `#F5C518` | Kuning |
| `orange` | `#F08A24` | Oranye |
| `red` | `#C8202F` | Merah |
| `pink` | `#F2A7C3` | Merah muda |
| `magenta` | `#C2185B` | Magenta |
| `lavender` | `#B39DDB` | Lavender |
| `leaf-green` | `#5BAA3A` | Hijau daun |
| `dark-green` | `#2E6B30` | Hijau tua |
| `brown` | `#6D4C35` | Cokelat |
| `terracotta` | `#B5563A` | Terakota |

Nilai hex adalah palet stylized buatan sendiri, bukan kode warna produk komersial.

### 3.3 `PlacedBrick` (T2)

| Field | Tipe | Constraint | Keterangan |
|---|---|---|---|
| `id` | string | unik per blueprint; pola `^(base\|stem\|leaf\|hub\|petal-L\d+\|center)-\d{2}$` | Deterministik dari generator |
| `partId` | `PartId` | FK `PartDef` | |
| `color` | `ColorId` | FK `Color` | |
| `pos` | `Vec3` | invariant grid untuk part `grid` | Pusat alas part |
| `rot` | `Vec3` (derajat) | `grid`: hanya `y ∈ {0,90,180,270}` | Euler `YXZ` |
| `step` | int ≥ 1 | `step > step(dependsOn[*])` | |
| `dependsOn` | string[] | FK ke `PlacedBrick.id`; kosong hanya di step 1 | |
| `insertDir` | `Vec3` | unit vector | Arah masuk saat animasi |
| `explodeDir` | `Vec3` | unit vector | |
| `explodeDist` | float ≥ 0 | | Jarak target sepanjang `explodeDir` pada explode = 1 (posisi aktual dihitung bertingkat lewat `explodeOffsets`, lihat [TRD §4.1](TRD.md#41-domain-srcdomain-typescript-murni-tanpa-import-threereact)) |
| `group` | enum | `base\|stem\|leaf\|head\|center` | Untuk panel langkah & isolasi |

### 3.4 `Blueprint` (T2)

| Field | Tipe | Keterangan |
|---|---|---|
| `schemaVersion` | `1` | Naik jika bentuk `PlacedBrick` berubah |
| `flowerId` | `FlowerId` | |
| `name` | string | Nama tampilan bunga |
| `stepCount` | int | `max(step)` |
| `bounds` | `{min,max}` | Untuk framing kamera |
| `cameraHome` | `{position,target}` | Dihitung dari `bounds` |
| `fingerprint` | string | Hash FNV-1a 32-bit dari `JSON.stringify(bricks)` berurutan. Dipakai untuk mendeteksi perubahan generator (§5) |

### 3.5 `Progress` (T3)

Key: `brickbloom:v1:progress:<flowerId>`

```json
{
  "flowerId": "mawar",
  "fingerprint": "9f2c1a7e",
  "placedIds": ["base-01", "stem-01", "stem-02"],
  "explode": 0,
  "updatedAt": "2026-12-01T07:12:00.000Z"
}
```

| Field | Tipe | Constraint |
|---|---|---|
| `flowerId` | `FlowerId` | sama dengan suffix key |
| `fingerprint` | string | harus sama dengan `Blueprint.fingerprint` saat ini, jika tidak lihat §5 |
| `placedIds` | string[] | setiap ID ada di blueprint, dan himpunannya dependency-closed |
| `explode` | float | 0..1 |
| `updatedAt` | ISO-8601 UTC | |

Aplikasi dimulai di layar galeri (kartu galeri membaca `localStorage` untuk menampilkan status progres tiap bunga). Saat user memilih bunga yang punya progres tersimpan belum selesai (`0 < placedIds.length < total`), `ResumeDialog` menawarkan **Lanjutkan** (memulihkan `placedIds` & `explode` di mode `BUILD`) atau **Mulai ulang** (menghapus key progres bunga tersebut dan tetap di `VIEW`). History undo/redo **tidak** disimpan; reload atau lanjutkan memulai riwayat kosong.

### 3.6 `Settings` (T3)

Key: `brickbloom:v1:settings`

```json
{ "muted": false, "reducedMotion": null }
```

`reducedMotion: null` berarti mengikuti `prefers-reduced-motion`; `true`/`false` adalah override user.

## 4. Batas ukuran & eviction

| Data | Batas | Mekanisme |
|---|---|---|
| History undo | 200 command | `[...history, cmd].slice(-200)` setelah push |
| Redo | dikosongkan pada aksi baru | standar |
| Progress | 1 entri per preset (4 di v1) | overwrite; tidak perlu eviction |
| Cache thumbnail | 16 part × 11 warna maksimum, praktiknya hanya kombinasi yang dipakai preset | dibuat lazy, tidak dihapus selama sesi |
| Ukuran `localStorage` | < 20 KB total (batas 400 ID; aktual preset v1: 23–57 brick per bunga) | tidak perlu kuota khusus |

## 5. Migrasi & kompatibilitas

| Kasus | Deteksi | Tindakan |
|---|---|---|
| Fingerprint sama | `progress.fingerprint === bp.fingerprint` | Muat apa adanya |
| Fingerprint beda (preset/generator berubah) | mismatch | Pertahankan ID yang masih ada, lalu ambil **closure terbesar** (buang ID yang dependensinya hilang). Beri tahu user "Bunga ini diperbarui; sebagian progres disesuaikan" |
| Prefix key `v1` → `v2` | key lama ditemukan saat boot | *(Rencana untuk v2)* Fungsi migrasi eksplisit `migrateV1toV2`. Jika gagal, hapus key lama |
| JSON rusak | `JSON.parse` / validasi gagal | Hapus key, mulai bersih |

## 6. Data uji

Sesuai aturan isolasi data uji: test unit dan e2e **tidak** memakai `localStorage` browser milik user.
- Vitest: `localStorage` dari `jsdom` per test, dibersihkan di `afterEach`.
- Playwright: setiap test memakai browser context baru (storage kosong). Tidak ada fixture yang ikut di build produksi.
