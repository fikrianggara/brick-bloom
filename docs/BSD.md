# BSD — Brick Bloom

> Business System Document · v0.1 · 2026-12-01 · Status: **Draft, menunggu review**

## 1. Posisi produk

Brick Bloom adalah aplikasi web statis untuk hiburan dan latihan merakit. Belum ada model monetisasi yang ditetapkan. Dokumen ini fokus pada biaya, batas konteks domain, risiko, dan komitmen kualitas, bukan proyeksi pendapatan.

## 2. Unit economics

| Komponen | Biaya v1 | Catatan |
|---|---|---|
| Server / backend | Rp0 | Tidak ada backend |
| Database | Rp0 | `localStorage` di browser user |
| Hosting statis | Rp0 pada tier gratis (mis. OpenBot site, GitHub Pages) | Kuota bandwidth tiap layanan perlu dicek saat memilih host |
| Aset 3D / audio | Rp0 | Geometri dan suara dibuat secara prosedural; tidak ada lisensi aset |
| Domain kustom (opsional) | Belum ditentukan | Hanya jika diputuskan |
| Biaya marginal per user | ≈ Rp0 | Semua komputasi di perangkat user; hanya transfer bundle (target ≤ 450 KB gzip) |

Biaya dominan adalah **waktu pengembangan**, bukan infrastruktur.

### Estimasi usaha (penilaian, bukan data historis)

| Fase | Isi | Estimasi |
|---|---|---|
| F1 · Fondasi domain | Katalog part, generator, validator, graph, 1 preset (Aster), test domain | 2–3 hari |
| F2 · Render & VIEW | Geometri prosedural, scene, kamera, explode | 2 hari |
| F3 · BUILD via shortcut + animasi | Store, director, undo/redo, autoplay | 2–3 hari |
| F4 · Drag-and-drop | Snap berbasis layar, ghost, tray, thumbnail | 2–3 hari |
| F5 · DISASSEMBLE + persistensi | Bongkar per brick dan semua, `localStorage`, migrasi | 1–2 hari |
| F6 · 3 preset tambahan + polish | Tulip, Mawar, Matahari; suara; review visual bersama Fikri | 2–4 hari |
| **Total** | | **11–17 hari kerja** |

Rentang lebar di F6 disebabkan iterasi estetika, yang sulit diprediksi sebelum prototipe pertama terlihat.

## 3. Bounded contexts (DDD)

```mermaid
flowchart LR
  subgraph Catalog["Catalog context"]
    P[PartDef, Color, FlowerParams]
  end
  subgraph Assembly["Assembly context (inti)"]
    G[Generator] --> B[Blueprint]
    B --> GR[Graph rules: closure, activeStep, isRemovable]
  end
  subgraph Session["Session context"]
    ST[Store: placed, mode, history]
  end
  subgraph Presentation["Presentation context"]
    R[Render] --- AN[AnimDirector]
    IN[Interaction: drag, shortcut]
  end
  subgraph Persistence["Persistence context"]
    LS[localStorage adapter]
  end
  Catalog -->|published language: types.ts| Assembly
  Assembly -->|Blueprint read-only| Session
  Session -->|state snapshot| Presentation
  Presentation -->|commands| Session
  Session -->|placedIds + fingerprint| Persistence
```

| Context | Owns | Aturan batas |
|---|---|---|
| Catalog | Definisi part, warna, preset | Data murni; tidak tahu soal session |
| Assembly | Aturan rakit: urutan, dependensi, validitas | TS murni; tanpa three/React/gsap; 100% bisa di-unit test |
| Session | Progres user saat ini, mode, undo | Satu-satunya yang boleh mengubah `placed` |
| Presentation | Visual, animasi, input | Hanya membaca state dan mengirim command; tidak menyimpan kebenaran |
| Persistence | Serialisasi progres | Anti-corruption layer: data rusak tidak bocor ke Session |

## 4. Risiko bisnis

| Risiko | Dampak | Kemungkinan | Mitigasi |
|---|---|---|---|
| Merek dagang "LEGO" atau kemiripan set komersial | Tinggi (permintaan takedown) | Sedang jika dipasarkan dengan merek | Nama orisinal "Brick Bloom"; tidak ada logo di stud; desain bunga dan palet warna sendiri; tidak menyebut merek di UI maupun metadata. Konsultasi hukum jika app dipublikasikan komersial |
| Bunga hasil generator kurang menarik | Sedang (user cepat bosan) | Sedang | Review visual per preset sebelum rilis; parameter mudah diubah |
| Drag 3D terasa sulit | Sedang | Sedang | Shortcut dan hint sebagai jalur alternatif; metrik error drag (PRD §6) |
| Performa di laptop lama | Rendah–sedang | Rendah | Budget NFR-01; fallback instancing |
| Scope creep (freeform, mobile, editor) | Tinggi untuk jadwal | Tinggi | Out-of-scope tertulis di PRD §3; fitur baru lewat dokumen perubahan |

## 5. Komitmen operasional

Aplikasi statis tidak punya SLA uptime sendiri; ketersediaannya mengikuti layanan hosting yang dipilih. Komitmen yang bisa dikendalikan:

| Komitmen | Target |
|---|---|
| Privasi | Tidak ada data yang keluar dari browser user: tanpa analytics, cookie pihak ketiga, maupun request jaringan setelah bundle dimuat |
| Kualitas rilis | Semua test lulus; 4 preset lolos validator; smoke test di 3 engine browser |
| Rollback | Setiap rilis adalah folder `dist/` statis; rollback = deploy ulang build sebelumnya |
| Kompatibilitas progres | Perubahan preset tidak boleh membuat app crash pada progres lama (DBD §5) |
