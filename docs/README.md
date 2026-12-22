# Dokumentasi TrueFinace

Dokumentasi proyek dikelompokkan berdasarkan tujuan agar mudah dinavigasi — baik untuk pengguna,
kontributor, maupun agen AI. Semua dokumen ditulis dalam Bahasa Indonesia dan diverifikasi terhadap
kode di repositori.

> **Aturan utama:** bila dokumen dan kode berbeda, **kode yang benar** — lalu perbarui dokumennya.
> Jangan menulis fitur yang belum ada sebagai fitur selesai.

## Peta dokumen

### Produk & arah

| Dokumen | Isi | Status |
|---|---|---|
| [PRD.md](PRD.md) | masalah, persona, tujuan, metrik, lingkup, aturan produk | Aktif |
| [CONCEPT.md](CONCEPT.md) | ringkasan konsep asli pemilik & tujuh prinsip desain | Referensi |
| [ASSUMPTIONS.md](ASSUMPTIONS.md) | asumsi yang diambil saat dokumen produk tidak mengatur | Aktif |
| [ROADMAP.md](ROADMAP.md) | status milestone M0–M9 dan rencana lanjutan | Aktif |
| [BACKLOG.md](BACKLOG.md) | daftar cerita pengguna dan tugas teknis beserta statusnya | Aktif |
| [CLOUD-SYNC.md](CLOUD-SYNC.md) | rencana sinkronisasi lintas jaringan via akun (Supabase) | **Rencana** — belum diimplementasikan |

### Arsitektur & teknis

| Dokumen | Isi |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | bentuk sistem, lapisan, invarian, alur data, hub, shell Tauri |
| [DECISIONS.md](DECISIONS.md) | 18 keputusan teknis (ADR-001…ADR-018) beserta konteks & konsekuensinya |
| [SYNC.md](SYNC.md) | TrueFinace Hub: protokol sinkronisasi LAN, keamanan, aturan konflik |
| [BACKUP.md](BACKUP.md) | tiga lapis cadangan, format berkas ber-checksum, aturan pemulihan |
| [NEWS.md](NEWS.md) | 12 sumber RSS berita, filter cakupan/bahasa, perilaku cache |
| [MCP.md](MCP.md) | server MCP untuk agen AI: tool, konfigurasi klien, batasan |
| [ANDROID.md](ANDROID.md) | resep build Windows (x64/ARM64) dan Android, tanda tangan rilis |
| [MAINTENANCE.md](MAINTENANCE.md) | perawatan rutin, aturan migrasi, checklist rilis |
| [BRANCHES.md](BRANCHES.md) | model branch, gaya commit, alur rilis |

### Desain & kualitas

| Dokumen | Isi |
|---|---|
| [DESIGN-STANDARDS.md](DESIGN-STANDARDS.md) | skala huruf, jarak, warna, gerak, daftar periksa "AI slop" |
| [UX-REVIEW.md](UX-REVIEW.md) | hasil uji kegunaan, performa, dan cacat yang sudah diperbaiki |
| [specs/quick-add.md](specs/quick-add.md) | spesifikasi fitur Quick Add (tujuan, alur, kriteria penerimaan) |

### Konteks proyek untuk agen AI & pengembang baru

Mulai dari [memory/README.md](memory/README.md). Sembilan dokumen di `docs/memory/` merangkum
tujuan, arsitektur, model data, alur, cara build, dependensi, keputusan, status, dan troubleshooting
— semuanya diturunkan dari kode, bukan asumsi.

| # | Dokumen | Isi |
|---|---|---|
| 1 | [01-ringkasan.md](memory/01-ringkasan.md) | tujuan, pengguna, MVP, fitur, batasan |
| 2 | [02-arsitektur.md](memory/02-arsitektur.md) | lapisan, struktur folder, berkas penting, alur data |
| 3 | [03-data-dan-domain.md](memory/03-data-dan-domain.md) | bentuk data, aturan uang, penyimpanan, protokol hub |
| 4 | [04-alur.md](memory/04-alur.md) | alur nyata aplikasi dari membuka sampai crash |
| 5 | [05-pengembangan.md](memory/05-pengembangan.md) | prasyarat, perintah, build desktop/Android, skrip verifikasi |
| 6 | [06-dependensi.md](memory/06-dependensi.md) | stack, dependensi, integrasi, environment variable |
| 7 | [07-keputusan.md](memory/07-keputusan.md) | aturan bisnis, invarian, ringkasan ADR |
| 8 | [08-status.md](memory/08-status.md) | status terkini, known issues, risiko, prioritas |
| 9 | [09-kontribusi.md](memory/09-kontribusi.md) | alur kontribusi, gate mutu, troubleshooting |

### Aset visual

- [`screenshots/`](screenshots) — 25 tangkapan layar build 0.9.0 (terang/gelap, desktop/HP,
  onboarding, privasi, sinkronisasi, berita).

## Dokumen di akar repositori

| Dokumen | Isi |
|---|---|
| [README.md](../README.md) | ringkasan produk, cara menjalankan, peta dokumentasi |
| [CHANGELOG.md](../CHANGELOG.md) | riwayat rilis mengikuti Keep a Changelog & SemVer |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | cara menyiapkan lingkungan, alur PR, standar kode |
| [SECURITY.md](../SECURITY.md) | cara melapor kerentanan & model keamanan |
| [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) | kode etik kontributor |
| [LICENSE](../LICENSE) | ketentuan lisensi (all rights reserved) |

## Konvensi dokumentasi

1. **Satu topik, satu tempat.** Dokumen fitur menjelaskan topiknya secara mendalam; dokumen lain
   merujuk dengan tautan, bukan menyalin ulang.
2. **Keputusan teknis dicatat sebagai ADR** di [DECISIONS.md](DECISIONS.md) dengan format
   Konteks → Keputusan → Alasan → Konsekuensi → Status.
3. **Status jujur.** Tandai rencana dengan *Rencana* dan sebutkan yang belum diverifikasi.
4. **Angka harus bisa diukur ulang** — sebutkan perintah atau berkas sumbernya (mis. `npm test`,
   `src/domain/balances.ts`).
5. **Perbarui bersama kode.** PR yang mengubah perilaku, skema data, atau status milestone wajib
   memperbarui dokumen terkait dan `CHANGELOG.md` bagian `[Unreleased]`.
6. **Tautan relatif** dipakai antar dokumen agar tetap bekerja di GitHub maupun lokal.
