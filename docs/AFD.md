# AFD — Brick Bloom

> Application Flow Document · v0.1 · 2026-12-01 · Status: **Draft, menunggu review**
> Rujukan: [PRD](PRD.md) · [TRD](TRD.md)

## 1. Pipeline umum

Semua input (drag, shortcut, klik toolbar) melewati jalur yang sama:

1. **Input**: pointer/keyboard ditangkap oleh `interaction/*`.
2. **Command**: diterjemahkan menjadi aksi store (`place`, `remove`, `undo`, ...).
3. **Validasi**: store menolak hasil yang melanggar dependency closure (no-op).
4. **State commit**: `placed`, `history`, `future` diperbarui; persistensi dijadwalkan (debounce 300 ms).
5. **Proyeksi visual**: animation director membuat timeline untuk selisih `placed`; render membaca state.

Jalur ini menjamin bahwa shortcut, drag, dan autoplay tidak pernah punya logika yang berbeda.

## 2. Alur pemilihan bunga

```mermaid
sequenceDiagram
  actor U as User
  participant G as Galeri
  participant S as Store
  participant Gen as Generator
  participant P as Storage
  participant R as Scene

  U->>G: klik kartu bunga atau Enter
  G->>S: selectFlower(id)
  S->>Gen: buildFlower(preset)
  Gen-->>S: Blueprint
  S->>S: validateBlueprint
  alt ada issue validasi
    S-->>G: tampilkan error, bunga tidak dimuat
  else valid
    S->>P: loadProgress(id)
    alt progres ada dan valid
      S-->>U: dialog Lanjutkan atau Mulai ulang
      U->>S: pilihan
    end
    S->>R: render blueprint dan kamera ke cameraHome
  end
```

Catatan: preset yang gagal validasi adalah bug developer. Test unit harus menangkapnya sebelum rilis; jalur error di runtime hanya pengaman.

## 3. Alur pasang via drag-and-drop

```mermaid
sequenceDiagram
  actor U as User
  participant T as Tray
  participant D as DragController
  participant S as Store
  participant A as AnimDirector
  participant R as Scene

  U->>T: pointerdown pada part
  T->>S: beginDrag(partId, color)
  S-->>D: candidateIds = slot langkah aktif yang cocok
  D->>R: munculkan ghost
  loop setiap frame selama drag
    D->>D: proyeksikan kandidat ke layar
    D->>D: pickSlot(cursor, kandidat, radiusPx)
    D->>S: updateSnap(id atau null)
    D->>R: ghost menempel ke slot atau mengikuti kursor
  end
  U->>D: pointerup
  alt snappedId ada
    D->>S: place([snappedId]) lalu endDrag
    S->>A: selisih placed
    A->>R: animasi duduk 150 ms
  else tidak menempel
    D->>S: endDrag tanpa perubahan
    D->>R: animasi batal 200 ms
  end
```

## 4. Alur pasang via shortcut, autoplay, dan interupsi

```mermaid
sequenceDiagram
  actor U as User
  participant K as Shortcuts
  participant S as Store
  participant A as AnimDirector

  U->>K: Space
  K->>S: placeNext()
  S->>S: id = brick pertama di langkah aktif menurut topoOrder
  S->>A: selisih placed
  A->>A: timeline aktif? progress(1)
  A->>A: timeline baru terbang lalu duduk
  U->>K: A
  K->>S: autoplay = true
  loop selama autoplay dan masih ada brick
    S->>S: placeNext()
    S->>A: selisih placed, stagger 120 ms
  end
  U->>K: Esc atau A
  K->>S: autoplay = false
  A->>A: progress(1) pada timeline aktif
```

## 5. Alur bongkar

```mermaid
sequenceDiagram
  actor U as User
  participant R as Scene
  participant S as Store
  participant A as AnimDirector

  U->>R: hover brick di mode DISASSEMBLE
  R->>S: isRemovable(id)?
  alt bisa dilepas
    R-->>U: outline oranye, cursor pointer
    U->>R: klik
    R->>S: remove([id])
    S->>A: animasi lepas 350 ms
  else masih menopang brick lain
    R-->>U: cursor not-allowed, tooltip
  end
  U->>S: D (bongkar semua)
  S->>S: urutan = reverse topoOrder dari placed
  S->>A: animasi lepas dengan stagger 120 ms
```

`removeAll()` dicatat sebagai **satu** `Command` di history, sehingga satu kali undo memulihkan seluruh bunga. Aturan yang sama berlaku untuk `completeStep()`.

## 6. State machine

### 6.1 Mode aplikasi

```mermaid
stateDiagram-v2
  [*] --> GALLERY
  GALLERY --> VIEW: selectFlower
  VIEW --> BUILD: tombol 2
  VIEW --> DISASSEMBLE: tombol 3
  BUILD --> VIEW: tombol 1
  BUILD --> DISASSEMBLE: tombol 3
  DISASSEMBLE --> BUILD: tombol 2
  DISASSEMBLE --> VIEW: tombol 1
  BUILD --> COMPLETE: semua brick terpasang
  COMPLETE --> VIEW: Lihat
  COMPLETE --> DISASSEMBLE: Bongkar
  COMPLETE --> GALLERY: Bunga lain
  VIEW --> GALLERY: G
  BUILD --> GALLERY: G
  DISASSEMBLE --> GALLERY: G
```

`COMPLETE` adalah overlay di atas mode BUILD, bukan mode store tersendiri. Overlay ini diturunkan dari `placed.size === bricks.length`.

### 6.2 Siklus hidup brick

```mermaid
stateDiagram-v2
  [*] --> Unplaced
  Unplaced --> Slot: brick di langkah aktif, mode BUILD
  Slot --> Ghosted: drag cocok dan menempel
  Ghosted --> Slot: kursor keluar radius snap
  Ghosted --> Placing: pointerup
  Slot --> Placing: Space atau autoplay
  Placing --> Placed: timeline selesai atau progress 1
  Placed --> Removing: klik di DISASSEMBLE, D, atau undo
  Removing --> Unplaced: timeline selesai
```

`Placing` dan `Removing` hanya state **visual**. Di store, brick sudah berstatus terpasang atau terlepas sejak aksi dijalankan.

### 6.3 Drag

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Dragging: pointerdown pada part aktif di tray
  Dragging --> Snapped: pickSlot mengembalikan id
  Snapped --> Dragging: pickSlot null
  Snapped --> Idle: pointerup lalu place
  Dragging --> Idle: pointerup lalu batal
  Dragging --> Idle: Esc
  Snapped --> Idle: Esc
```

Selama `Dragging`/`Snapped`, `OrbitControls` dinonaktifkan agar drag tidak memutar kamera.

## 7. Penanganan pengecualian

| Kondisi | Deteksi | Perilaku |
|---|---|---|
| WebGL2 tidak tersedia | `canvas.getContext('webgl2') === null` saat boot | Halaman fallback statis: penjelasan + daftar browser yang didukung. Tidak ada crash |
| WebGL context lost | event `webglcontextlost` | Overlay "Memuat ulang tampilan…"; saat `webglcontextrestored`, geometri dibangun ulang dari cache parameter. State tidak hilang |
| Drop di luar slot | `snappedId === null` saat pointerup | Animasi batal; tidak ada perubahan state; tidak ada pesan error |
| Part salah untuk langkah aktif | tray item `disabled` | Drag tidak dimulai; tooltip "Belum dibutuhkan di langkah ini" |
| Lepas brick penopang | `isRemovable === false` | Klik diabaikan; tooltip penjelasan |
| Aksi melanggar closure (bug) | store guard | No-op + `console.warn` di dev |
| `localStorage` penuh atau diblokir | exception saat `setItem` | Tangkap; toast sekali per sesi "Progres tidak bisa disimpan"; app tetap jalan |
| Data progres rusak atau versi lama | parse/validasi gagal | Hapus key terkait, mulai bersih |
| Spam shortcut | rate limit 120 ms, `progress(1)` | Tidak ada antrean animasi menumpuk |
| Pindah tab saat autoplay | `visibilitychange` hidden | Autoplay dijeda; dilanjutkan manual dengan `A` |

## 8. Layout UI

```
┌──────────────────────────────────────────────────────────────┐
│ Brick Bloom · Mawar      [1 View][2 Build][3 Bongkar]   ? ⚙ │  toolbar
├───────────┬──────────────────────────────────────────────────┤
│ Langkah   │                                                  │
│ 5 / 12    │                                                  │
│ ───────── │                  canvas 3D                       │
│ Kelopak   │                                                  │
│ lapis 1   │                                                  │
│ 5 brick   │                                                  │
│ [H] Hint  │                                       Explode ▭  │
├───────────┴──────────────────────────────────────────────────┤
│ Tray:  ◧ petal-2x3 merah ×3   ◧ hub-2x2 kuning ×0 (redup)    │  tray
│ Space pasang · ← undo · A auto · E explode · ? bantuan       │  hint bar
└──────────────────────────────────────────────────────────────┘
```
