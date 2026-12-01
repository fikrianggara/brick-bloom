# PRD — Brick Bloom

> Product Requirements Document · v0.1 · 2026-12-01 · Status: **Draft, menunggu review**

## 1. Ringkasan

Brick Bloom adalah web app 3D (three.js) untuk menjelajahi bunga yang tersusun dari brick bergaya mainan. User dapat **melihat** bunga dari segala sudut, **membongkar** bunga, dan **menyusunnya kembali secara terpandu**. Penyusunan bisa dilakukan dengan drag-and-drop atau tombol shortcut, dan setiap pemasangan menampilkan animasi brick yang masuk ke posisinya. User memilih bunga yang ingin dibangun dari galeri.

### Keputusan yang sudah ditetapkan

| Keputusan | Pilihan | Konsekuensi |
|---|---|---|
| Mode menyusun | **Terpandu** | Setiap brick punya slot tujuan yang sudah ditentukan. Tidak ada mode bebas (freeform) di v1 |
| Tingkat realisme | **Stylized** | Brick memakai grid stud sederhana. Geometri dibuat secara prosedural, bukan replika part resmi |
| Target device | **Desktop** | Input mouse + keyboard. Touch/mobile di luar scope v1 |
| Sumber blueprint | **Generator parametrik in-house** | Tanpa aplikasi pihak ketiga (LeoCAD/Studio) |

### Masalah yang dijawab

1. Model 3D bunga biasa hanya bisa dilihat; user tidak memahami bagaimana bunga itu *tersusun*.
2. Instruksi rakit berbentuk gambar 2D statis sulit dibaca untuk bentuk radial seperti kelopak.
3. Belum ada cara interaktif dan ringan (tanpa instalasi) untuk berlatih merakit bunga dari brick.

## 2. Persona

| Persona | Kebutuhan | Fitur utama yang dipakai |
|---|---|---|
| **Penjelajah santai** — membuka app untuk hiburan singkat | Melihat bunga cantik, menekan satu tombol dan menonton bunga tersusun | Galeri, auto-build, orbit kamera |
| **Perakit telaten** — ingin menyusun sendiri langkah demi langkah | Panduan jelas, umpan balik saat salah, bisa undo | Mode BUILD, drag-and-drop, hint, undo/redo |
| **Power user keyboard** — terbiasa dengan shortcut | Merakit tanpa mouse, cepat | Shortcut Space/Backspace/A/D/E, help overlay |
| **Desainer bunga (internal/dev)** — menambah bunga baru | Membuat preset baru tanpa menyentuh koordinat brick | Generator parametrik, validator blueprint |

## 3. Scope

### In-scope v1
- Galeri dengan 4 preset bunga: **Aster (daisy)**, **Tulip**, **Mawar**, **Matahari**.
- Tiga mode: `VIEW`, `BUILD` (terpandu), `DISASSEMBLE`.
- Drag-and-drop dari tray ke slot, dengan ghost preview dan snapping.
- Shortcut keyboard untuk semua aksi utama.
- Animasi pasang dan lepas, auto-build, bongkar semua, exploded view.
- Simpan progres per bunga di `localStorage`.

### Out-of-scope v1
- Mode freeform, editor bunga di dalam app, akun/login, backend.
- Touch/mobile, VR/AR.
- Part realistis (klip, engsel, SNOT) atau replika set komersial.
- Multi-bahasa (UI v1 berbahasa Indonesia).

## 4. Functional Requirements

### Galeri & pemilihan bunga
- **FR-01** Galeri menampilkan semua preset (nama, thumbnail, jumlah brick, jumlah langkah, status progres: belum mulai / x% / selesai).
- **FR-02** Memilih bunga memuat blueprint-nya. Jika ada progres tersimpan, user ditawari *Lanjutkan* atau *Mulai ulang*.
- **FR-03** Shortcut `G` membuka galeri dari mode mana pun. Animasi yang sedang berjalan diselesaikan seketika lebih dulu.

### Mode VIEW
- **FR-10** Kamera orbit (drag kiri), pan (drag kanan), zoom (scroll), dengan batas jarak min/max agar bunga tidak hilang dari layar.
- **FR-11** Slider exploded view 0–100% (`E` toggle 0% ↔ 100%) menggeser brick menjauh sepanjang vektor explode masing-masing.
- **FR-12** Hover pada brick menampilkan tooltip: nama part, warna, langkah ke-n.
- **FR-13** `R` mengembalikan kamera ke posisi default yang membingkai seluruh bunga.

### Mode BUILD (terpandu)
- **FR-20** *Langkah aktif* = langkah terkecil yang masih punya brick belum terpasang dengan semua dependensinya sudah terpasang.
- **FR-21** Tray menampilkan part yang dibutuhkan langkah aktif beserta jumlah sisanya. Part yang tidak dibutuhkan langkah aktif tidak bisa di-drag.
- **FR-22** Drag dari tray memunculkan ghost brick yang mengikuti kursor. Jika kursor dalam radius snap dari proyeksi layar slot valid, ghost menempel ke slot dan diberi outline valid.
- **FR-23** Melepas ghost pada slot valid memasang brick dengan animasi duduk (*seat*). Melepas di luar slot mengembalikan brick ke tray dengan animasi singkat, tanpa mengubah state.
- **FR-24** `Space` / `→` memasang brick berikutnya pada langkah aktif dengan animasi penuh (terbang dari tray → turun ke slot).
- **FR-25** `Shift+Space` menyelesaikan seluruh langkah aktif dengan animasi berurutan.
- **FR-26** `A` mengaktifkan/menghentikan auto-build sampai bunga selesai. `Esc` juga menghentikannya.
- **FR-27** `H` (hint) menyorot slot tujuan berikutnya dengan pulse selama 1,5 detik dan memutar kamera agar slot terlihat jika perlu.
- **FR-28** Undo/redo: `Backspace` / `←` / `Ctrl/Cmd+Z` untuk undo, `Ctrl/Cmd+Shift+Z` untuk redo. Riwayat berlaku per sesi bunga.
- **FR-29** Saat langkah selesai, panel langkah maju dan menampilkan ringkasan langkah berikutnya. Saat bunga selesai, tampil layar selesai dengan opsi *Lihat*, *Bongkar*, *Bunga lain*.

### Mode DISASSEMBLE
- **FR-30** Klik brick terpasang yang **tidak menopang brick terpasang lain** untuk melepasnya (animasi terbang ke tray).
- **FR-31** Brick yang masih menopang brick lain ditandai tidak bisa dilepas saat di-hover (cursor `not-allowed` + tooltip "Lepas dulu brick di atasnya").
- **FR-32** `D` membongkar semua brick dalam urutan topologis terbalik, dengan animasi berurutan.
- **FR-33** Setelah membongkar sebagian, user bisa kembali ke BUILD dan langkah aktif dihitung ulang sesuai FR-20.

### Umum
- **FR-40** Mode dipilih dari toolbar (`1` VIEW, `2` BUILD, `3` DISASSEMBLE).
- **FR-41** `?` membuka overlay daftar shortcut.
- **FR-42** Progres (brick terpasang, posisi explode) tersimpan otomatis ke `localStorage` maksimal 500 ms setelah perubahan.
- **FR-43** Suara klik saat brick terpasang/terlepas, dengan toggle `M` (mute). Suara disintesis WebAudio, tanpa file audio.
- **FR-44** Jika `prefers-reduced-motion` aktif, animasi terbang diganti transisi singkat (≤120 ms) tanpa lintasan.

## 5. Non-Functional Requirements

Angka di bawah adalah **target** yang akan diukur. Belum ada pengukuran.

| ID | Requirement | Target | Cara ukur |
|---|---|---|---|
| NFR-01 | Frame rate saat animasi | ≥ 55 fps rata-rata pada laptop dengan GPU terintegrasi, 1920×1080 | `r3f-perf` / Chrome Performance, bunga terbesar, auto-build |
| NFR-02 | Ukuran blueprint | ≤ 400 brick per bunga | Unit test generator |
| NFR-03 | Bundle awal | ≤ 450 KB gzip JS | `vite build` + `rollup-plugin-visualizer` |
| NFR-04 | Waktu siap interaksi | ≤ 2,5 s pada broadband, cache kosong | Lighthouse desktop, metrik TTI |
| NFR-05 | Generate blueprint | ≤ 50 ms per preset di main thread | Benchmark Vitest |
| NFR-06 | Respons input | Ghost mengikuti kursor tanpa jeda frame yang terlihat (update per frame) | Inspeksi manual + Performance trace |
| NFR-07 | Determinisme | Preset yang sama selalu menghasilkan blueprint identik | Snapshot test |
| NFR-08 | Browser | Chrome, Edge, Firefox, Safari versi terbaru dengan WebGL2 | Smoke test Playwright (chromium, firefox, webkit) |
| NFR-09 | Aksesibilitas | Semua aksi utama bisa dilakukan dengan keyboard; kontras teks UI ≥ 4.5:1 | Checklist + axe |
| NFR-10 | Kualitas | 100% test lulus sebelum merge; coverage `src/domain` ≥ 90% | Vitest coverage |

## 6. Success Metrics

Tanpa backend, metrik v1 diukur lewat sesi uji pengguna dan test, bukan analytics produksi.

| Metrik | Rumus | Target |
|---|---|---|
| Tingkat penyelesaian rakit | `bunga selesai dirakit / bunga yang dimulai di mode BUILD` | ≥ 70% pada sesi uji 5 orang |
| Error drag | `drop gagal / total drop` | ≤ 15% |
| Ketergantungan hint | `penggunaan hint / total brick dipasang manual` | ≤ 10% |
| Validitas preset | `preset lolos validator / total preset` | 100% |

## 7. Asumsi & risiko

| # | Asumsi / risiko | Status | Mitigasi |
|---|---|---|---|
| A1 | ≤ 400 brick cukup untuk bunga yang terlihat bagus | Asumsi, verifikasi di prototipe | Tambah instancing jika naik |
| A2 | Snapping berbasis jarak di layar cukup akurat untuk slot yang berdekatan (kelopak) | Asumsi | Hanya slot langkah aktif yang jadi kandidat; radius snap dinamis |
| R1 | Merek dagang "LEGO" | Risiko IP | Nama, UI, dan aset tidak memakai merek atau logo; desain bunga orisinal |
| R2 | Kualitas estetika bunga hasil generator | Risiko desain | Review visual per preset bersama Fikri sebelum rilis |
