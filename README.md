# Brick Bloom

Web app 3D (three.js) untuk menjelajahi, membongkar, dan menyusun bunga dari brick bergaya mainan secara terpandu, lewat drag-and-drop atau shortcut keyboard, dengan animasi pemasangan.

Status: **tahap spesifikasi**. Belum ada kode aplikasi.

## Keputusan v1

- Mode menyusun: **terpandu** (brick dipasang ke slot yang sudah ditentukan)
- Realisme: **stylized** (grid stud, geometri prosedural)
- Target: **desktop** (mouse + keyboard)
- Blueprint: **generator parametrik in-house**, tanpa aplikasi pihak ketiga

## Arsitektur & Dokumentasi Resmi

| Dokumen | Isi |
|---|---|
| [PRD](docs/PRD.md) | Masalah, persona, FR/NFR, metrik, scope |
| [TRD](docs/TRD.md) | Stack, skema data, generator, validator, store, animasi, shortcut, test |
| [AFD](docs/AFD.md) | Sequence diagram, state machine, penanganan error, layout UI |
| [DBD](docs/DBD.md) | Topologi penyimpanan, ERD, kamus data, migrasi progres |
| [BSD](docs/BSD.md) | Biaya, estimasi usaha, bounded context, risiko |
| [System Architecture](docs/SYSTEM_ARCHITECTURE.md) | Topologi, lapisan, folder, port, design system, keamanan, gerbang kualitas |
