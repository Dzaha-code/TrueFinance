<div align="center">

# TrueFinace

**Dompet, sekaligus kompas keuanganmu.**

Aplikasi keuangan pribadi *local-first* untuk pengguna Indonesia: mencatat pengeluaran di bawah
10 detik, menghitung saldo dari transaksi (bukan diketik manual), lalu menunjukkan arah lewat
catatan yang menjelaskan alasannya.

[![CI](https://github.com/Dzaha-code/TrueFinance/actions/workflows/ci.yml/badge.svg)](https://github.com/Dzaha-code/TrueFinance/actions/workflows/ci.yml)
[![Versi](https://img.shields.io/badge/versi-0.9.0-2f6f4e)](CHANGELOG.md)
[![Lisensi](https://img.shields.io/badge/lisensi-perorangan-lightgrey)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A522.6-3c873a)](package.json)

</div>

![Beranda TrueFinace](docs/screenshots/01-beranda-terang.png)

## Sorotan

- **Data tinggal di perangkat.** Tanpa akun cloud, tanpa telemetri, tanpa analytics.
- **Uang selalu integer rupiah.** Tidak ada float untuk nominal; saldo dihitung dari transaksi
  dengan satu sumber kebenaran di `src/domain/balances.ts`.
- **Local-first, tetap bisa sinkron.** Hub LAN opsional di komputer sendiri menyamakan data HP dan
  laptop tanpa server pihak ketiga.
- **Tauri 2 (desktop + Android).** Artefak Windows x64, Windows ARM64, dan APK Android sudah
  dibangun untuk versi 0.9.0.

## Daftar isi

- [Status rilis](#status-rilis)
- [Fitur](#fitur)
- [Tangkapan layar](#tangkapan-layar)
- [Cara menjalankan](#cara-menjalankan)
- [Arsitektur](#arsitektur)
- [Sinkronisasi antarperangkat (opsional)](#sinkronisasi-antarperangkat-opsional)
- [Server MCP untuk agen AI (opsional)](#server-mcp-untuk-agen-ai-opsional)
- [Berita ekonomi (opsional)](#berita-ekonomi-opsional)
- [Cadangan dan keamanan data](#cadangan-dan-keamanan-data)
- [Pengujian & kualitas](#pengujian--kualitas)
- [Batasan yang jujur](#batasan-yang-jujur)
- [Peta jalan](#peta-jalan)
- [Dokumentasi](#dokumentasi)
- [Kontribusi & keamanan](#kontribusi--keamanan)
- [Lisensi](#lisensi)

## Status rilis

| | |
|---|---|
| Versi | **0.9.0** (19 Desember 2026) — riwayat di [CHANGELOG.md](CHANGELOG.md) |
| Tahap | M0–M5 selesai · M6 (insight/laporan) sebagian · M7 (keamanan/backup) sebagian · M8 (UX/desain) sebagian besar · M9 (packaging) sebagian |
| Tes | **68 lulus**, 0 gagal (`npm test`) |
| Build | Vite ± 1,9 dtk · JS utama 428 kB (128 kB gzip) + layar sambutan 40 kB (15 kB gzip) · CSS 46 kB (10 kB gzip) |
| Artefak | Windows x64: exe **5,93 MB** + installer NSIS **1,93 MiB** · Windows ARM64: exe **5,20 MB** + installer **1,78 MiB** · Android: APK **6,60 MB** (V2) + AAB **4,27 MB** |
| Verifikasi | 25 tangkapan layar di [`docs/screenshots`](docs/screenshots), 0 error konsol, 0 overflow di 390 px, 0 temuan audit slop |
| Belum dijalankan | Uji di perangkat Android fisik, audit pembaca layar dengan alat nyata, auto-update |

## Fitur

| Bagian | Isi |
|---|---|
| **Sambutan** | latar ASCII bergerak (`GradientASCII`), judul `ASCIIText`, tagline jatuh (`FallingText`) — semua komponen lokal, tanpa CDN |
| **Onboarding** | 4 langkah, bisa dilewati; banyak akun sekaligus (bank/e-wallet Indonesia), saldo boleh kosong; kategori bisa dicentang & ditambah; opsi "coba dengan data contoh" |
| **Beranda** | bento 12 kolom: total saldo + strip akun, pemasukan/pengeluaran + sparkline 7 hari, sorotan "yang ditabung", arus kas 7 hari, budget, catatan, transaksi terbaru |
| **Quick Add** | parser `50rb`, `1,5jt`, `2jt500`, `1.500.000`; chip kategori favorit; pintasan `Ctrl/Cmd+N`; simpan & tambah lagi; buat akun tujuan transfer langsung dari form |
| **Transaksi** | grup per hari + subtotal, pencarian, filter tipe, ubah/duplikat/hapus dengan undo (`Ctrl+Z`) |
| **Akun** | saldo dihitung dari transaksi, arsip (bukan hapus keras), 4 digit terakhir, email/username, monogram bank & e-wallet |
| **Rencana** | tab Budget / Berulang / Target / Utang; kategori bisa ditambah; budget + template 50-30-20 & saran dari riwayat; transaksi berulang (auto/konfirmasi, susul yang terlewat); target & dana darurat dengan input langsung; utang dua arah + arsip |
| **Aset** | aset + valuasi berkala, grafik nilai per aset, alokasi, untung/rugi, kekayaan bersih |
| **Laporan** | ringkasan bulanan, tren 6 bulan, kategori, ekspor CSV |
| **Pengaturan** | tema terang/gelap, mode privasi scramble, PIN, backup terenkripsi, pulihan cepat (6 snapshot), pulihkan, reset, sinkronisasi |
| **Panduan** | 13 langkah dengan sorotan elemen, navigasi keyboard, bisa dibuka lagi kapan saja; tidak pernah mengubah data pengguna |
| **Berita** | RSS ekonomi dari 12 sumber (lokal/internasional, Indonesia/English), filter cakupan & bahasa, cache 5 menit lewat hub |

## Tangkapan layar

<p align="center">
  <img src="docs/screenshots/02-beranda-gelap.png" width="49%" alt="Beranda tema gelap" />
  <img src="docs/screenshots/05-rencana-budget.png" width="49%" alt="Halaman Rencana — budget" />
</p>
<p align="center">
  <img src="docs/screenshots/10-onboarding-akun.png" width="49%" alt="Onboarding — menambah akun" />
  <img src="docs/screenshots/20-berita.png" width="49%" alt="Halaman berita ekonomi" />
</p>

Lebih dari 25 tangkapan layar (terang/gelap, desktop/HP, onboarding, sinkronisasi, berita) ada di
[`docs/screenshots/`](docs/screenshots).

## Cara menjalankan

Prasyarat minimum: **Node.js ≥ 22.6** (dipakai untuk `--experimental-strip-types` pada tes dan
tool) dan npm.

```bash
npm install
npm run dev:demo        # aplikasi dengan data contoh (paling cepat untuk melihat semuanya)
```

| Perintah | Kegunaan |
|---|---|
| `npm run dev` | server pengembangan di port 5273 (tanpa membuka browser) |
| `npm run dev:demo` | idem, langsung membuka browser |
| `npm run build` | typecheck + build produksi ke `dist/` |
| `npm run preview:web` | menyajikan hasil build di `localhost:5274` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | 68 tes domain (money, saldo, budget, berulang, aset, insight, backup, merge) |
| `npm run smoke` | memeriksa data contoh: saldo & insight |
| `npm run perf` | benchmark 50.000 transaksi, target < 100 ms per operasi |
| `npm run hub` | hub sinkronisasi lokal + menyajikan `dist/` untuk HP (port 5277) |
| `npm run mcp` | server MCP stdio untuk opencode / Hermes |
| `npm run mcp:demo` | contoh percakapan MCP yang bisa dibaca manusia |
| `npm run app:check` / `app:build` | `cargo check` / build release shell Tauri |
| `npm run tauri` | meneruskan perintah ke CLI Tauri (`tauri build`, `tauri android build`, …) |

Build desktop dan Android membutuhkan Rust, JDK 17, Android SDK, dan NDK — resep lengkap ada di
[docs/ANDROID.md](docs/ANDROID.md). Skrip `test:*` untuk verifikasi browser/sinkronisasi dijelaskan
di [Pengujian & kualitas](#pengujian--kualitas).

## Arsitektur

```
src/
  App.tsx        shell: rail, panel, top nav, routing hash, kunci aplikasi, transisi halaman
  components/    ui.tsx (ikon, sheet, toast, Money, privasi), QuickAdd, Tour, SyncCard, reactbits/
  data/          db.ts (skema + migrasi), store.tsx (aksi), sync.ts + syncEngine.tsx, backup.ts, seed.ts
  domain/        fungsi murni: balances, budgets, recurring, assets, insights, scan, merge, backupFile
  lib/           money.ts, date.ts, ids.ts, crypto.ts, color.ts, rss.ts, hub.ts
  views/         Dashboard, Transaksi, Akun, Rencana, Aset, Laporan, Berita, Pengaturan, Onboarding, Welcome
server/          hub.mjs (HTTP + pair + sync + news), store.mjs (berkas + lock), news.mjs (RSS)
tools/           mcp-server.mjs, 27 skrip verifikasi & utilitas
tests/           runner Node --experimental-strip-types + 68 tes domain
db/schema.sql    skema SQLite target untuk M7 (belum dipakai runtime)
src-tauri/       shell Tauri 2 (Rust) + proyek Android (gen/android)
```

Prinsip yang dipegang:

1. **Logika uang adalah fungsi murni** di `domain/`, bebas React dan DB, dan dites.
2. **Saldo tidak pernah diketik** — selalu dihitung dari transaksi (`totalBalance`).
3. **Tidak menyimpan password/PIN/OTP bank** — hanya nama akun, jenis, dan 4 digit terakhir.
4. **Backup terenkripsi** AES-256-GCM, kunci dari PBKDF2-SHA256 310.000 iterasi, format `truefinace-backup`.
5. **CSP ketat** dan capabilities minimum (`core:default`) di shell Tauri.
6. **Teks UI Bahasa Indonesia**, tanpa jargon dan tanpa menghakimi; insight selalu menyebut
   "pedoman umum, bukan nasihat keuangan".

Aturan visual (skala huruf, jarak, warna, gerak, daftar "AI slop"):
[docs/DESIGN-STANDARDS.md](docs/DESIGN-STANDARDS.md). Penjelasan lebih dalam:
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · keputusan teknis:
[docs/DECISIONS.md](docs/DECISIONS.md) (ADR-001…ADR-018).

## Sinkronisasi antarperangkat (opsional)

Local-first tetap dipegang: titik temunya **hub** yang berjalan di komputermu sendiri, bukan server orang lain.

```
HP (browser)  ──Wi-Fi──▶  Hub di komputer  ◀──Wi-Fi──  Laptop
                              │
                              └── server/data/db.json  (satu berkas)
```

1. Di aplikasi desktop: **Pengaturan → Sinkronisasi → Nyalakan hub**. Aplikasi menjalankan hub
   sendiri (tanpa terminal) lalu menampilkan alamat LAN dan **kode 6 angka**.
   Tanpa aplikasi desktop, jalankan `npm run hub` — terminal menampilkan hal yang sama.
2. Buka `http://<ip-komputer>:5277` di HP (hub sekaligus menyajikan aplikasi).
3. **Pengaturan → Sinkronisasi** → isi alamat + kode → **Pasangkan perangkat**.
4. Perangkat berikutnya: **Kode perangkat baru** di perangkat yang sudah tersambung.

Kode hanya sekali per perangkat; setelah itu token tersimpan dan sinkronisasi berjalan otomatis
(tarik tiap 8 detik saat aplikasi aktif, dorong ±1 detik setelah ada perubahan). Penggabungan
dilakukan per `id`: `updatedAt` terbaru menang, tie-break deterministik, soft delete ikut tersinkron.
Tema, mode privasi, dan PIN **tidak** ikut — itu milik masing-masing perangkat.

Detail, aturan konflik, dan keamanannya: [docs/SYNC.md](docs/SYNC.md) · keputusan: ADR-016.
Rencana sinkronisasi lintas jaringan (belum diimplementasikan): [docs/CLOUD-SYNC.md](docs/CLOUD-SYNC.md).

## Server MCP untuk agen AI (opsional)

```bash
npm run mcp        # stdio JSON-RPC, membaca/menulis server/data/db.json
npm run mcp:demo   # contoh percakapan
```

Tool: `finance_summary`, `list_accounts`, `list_transactions`, `add_transaction`, `list_budgets`.
Server memakai logika domain yang sama dengan aplikasi, jadi saldo yang dilaporkan agen identik
dengan yang tampil di layar. Konfigurasi untuk opencode / Hermes / klien `mcpServers` ada di
[docs/MCP.md](docs/MCP.md).

## Berita ekonomi (opsional)

Halaman **Berita** menarik RSS publik (CNBC Indonesia, Kontan, Antara, Katadata, Tempo, dan sumber
internasional) lewat hub — tanpa kunci API, tanpa layanan perantara. Dua sumbu saringan: cakupan
(lokal/internasional) dan bahasa (Indonesia/English). Chip filter per media, muat bertahap, cache
5 menit. Detail dan batasannya: [docs/NEWS.md](docs/NEWS.md).

## Cadangan dan keamanan data

- **Tiga lapis pertahanan:** database utama di `localStorage`, 6 snapshot lokal otomatis (harian
  dan sebelum pemulihan/impor/reset/sinkronisasi), dan berkas ekspor ber-checksum SHA-256 atau
  terenkripsi passphrase (PBKDF2 + AES-256-GCM).
- **Pemulihan aman:** file divalidasi sebelum menyentuh penyimpanan, snapshot diambil lebih dulu,
  dan pengaturan perangkat (PIN, tema, privasi, bahasa) tidak ikut terganti.
- **Data rusak dikarantina**, tidak dihapus; `ErrorBoundary` menyediakan tombol pulihkan snapshot.
- Detail: [docs/BACKUP.md](docs/BACKUP.md) · kebijakan & model keamanan: [SECURITY.md](SECURITY.md).

## Pengujian & kualitas

```bash
npm test                    # 68 tes domain (tanpa bundler, runner Node sendiri)
npm run smoke               # data contoh: saldo & insight
npm run perf                # 50.000 transaksi, target < 100 ms per operasi
npm run test:sync           # hub: pair, gabung, 401 untuk token/kode palsu
npm run test:mcp            # MCP: handshake, 5 tool, tulis transaksi
npm run test:pair           # pasangkan lewat UI, data tetap utuh
npm run test:news           # RSS: 12 sumber, cache, filter
npm run test:backup         # cadangan & pemulihan di browser (butuh preview/hub + Chrome)
node tools/e2e.mjs          # tangkapan layar + smoke seluruh halaman (butuh preview)
node tools/slop-check.mjs   # audit tipografi, kontras, kartu bersarang, heading
```

Tes domain tidak memakai bundler: runner kecil di `tests/assert.ts` + `--experimental-strip-types`,
sehingga `domain/` terbukti bebas dari React. Ada *property test* untuk invarian "jumlah saldo semua
akun = total kekayaan tunai". CI di [`.github/workflows/ci.yml`](.github/workflows/ci.yml)
menjalankan `typecheck`, `test`, `smoke`, dan `build` pada setiap push/PR ke `main`.

## Batasan yang jujur

- Penyimpanan masih **JSON terversi di localStorage**; `db/schema.sql` sudah disiapkan untuk SQLite
  tetapi belum diaktifkan karena harus diuji bersama backup/restore (M7). Di Android, `localStorage`
  bisa dibersihkan sistem saat penyimpanan menipis — ini alasan utama migrasi ke app-data mendesak.
- **APK, exe, dan installer NSIS sudah dibangun**, tetapi belum dicoba di perangkat fisik
  maupun dipasang lewat installer di mesin bersih. Ukuran dan resep build:
  [docs/ANDROID.md](docs/ANDROID.md).
- Sinkronisasi hanya di **LAN**, HTTP tanpa TLS, tanpa enkripsi ujung-ke-ujung; hub harus menyala.
- Hapus permanen budget/target/utang belum punya *tombstone*, jadi bisa muncul kembali dari
  perangkat lain setelah sinkronisasi.
- Berita hanya judul + ringkasan; belum ada indikator makro (BI rate, inflasi, kurs).
- Keystore rilis tersimpan lokal di `src-tauri/gen/android/` (gitignored). Kalau file itu hilang,
  pembaruan aplikasi yang sudah terpasang tidak bisa ditandatangani ulang dengan kunci yang sama.
- Sinkronisasi lewat akun (ala FlexStudy) masih rencana: [docs/CLOUD-SYNC.md](docs/CLOUD-SYNC.md).
- i18n baru Bahasa Indonesia; auto-kategorisasi dan impor rekening bank belum ada.

## Peta jalan

| Tahap | Isi | Status |
|---|---|---|
| M0–M5 | fondasi domain, data, UI inti, budget, aset, utang | selesai |
| M6 | insight (9 aturan), laporan, auto-kategori, pengingat | sebagian (auto-kategori & notifikasi belum) |
| M7 | kunci aplikasi, backup terenkripsi, restore, SQLite + SQLCipher | sebagian (SQLite/SQLCipher belum) |
| M8 | desain bento, animasi, panduan, aksesibilitas dasar | sebagian besar (audit pembaca layar nyata belum) |
| M9 | packaging desktop + Android, auto-update | sebagian (exe + installer + APK/AAB jadi; auto-update & uji perangkat belum) |
| lanjutan | relay cloud opsional (E2EE), indikator ekonomi, impor rekening | belum |

Rincian per milestone: [docs/ROADMAP.md](docs/ROADMAP.md) · daftar tugas:
[docs/BACKLOG.md](docs/BACKLOG.md).

## Dokumentasi

Peta lengkap semua dokumen ada di [docs/README.md](docs/README.md). Mulai dari sini:

| Dokumen | Isi |
|---|---|
| [docs/PRD.md](docs/PRD.md) · [docs/CONCEPT.md](docs/CONCEPT.md) | masalah, persona, lingkup, prinsip produk |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | lapisan, invarian, alur data, hub, shell Tauri |
| [docs/DECISIONS.md](docs/DECISIONS.md) | 18 keputusan teknis (ADR-001…ADR-018) |
| [docs/SYNC.md](docs/SYNC.md) · [docs/BACKUP.md](docs/BACKUP.md) | sinkronisasi hub LAN · cadangan & pemulihan |
| [docs/NEWS.md](docs/NEWS.md) · [docs/MCP.md](docs/MCP.md) | sumber RSS berita · server MCP |
| [docs/ANDROID.md](docs/ANDROID.md) | resep build Windows & Android |
| [docs/DESIGN-STANDARDS.md](docs/DESIGN-STANDARDS.md) · [docs/UX-REVIEW.md](docs/UX-REVIEW.md) | standar visual · hasil uji kegunaan |
| [docs/ROADMAP.md](docs/ROADMAP.md) · [docs/BACKLOG.md](docs/BACKLOG.md) | rencana & status pekerjaan |
| [docs/memory/README.md](docs/memory/README.md) | **konteks lengkap untuk agen AI / pengembang baru** (9 dokumen, diverifikasi ke kode) |
| [CONTRIBUTING.md](CONTRIBUTING.md) · [docs/BRANCHES.md](docs/BRANCHES.md) · [docs/MAINTENANCE.md](docs/MAINTENANCE.md) | cara berkontribusi, model branch, perawatan rilis |

Catatan kerja harian pemilik disimpan di `notes/` (lokal, di-ignore Git — bukan bagian dokumentasi).

## Kontribusi & keamanan

Kontribusi terbuka lewat issue dan pull request. Baca [CONTRIBUTING.md](CONTRIBUTING.md) dan
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) lebih dulu. Untuk kerentanan keamanan, **jangan** buka
issue publik — ikuti [SECURITY.md](SECURITY.md).

## Lisensi

Hak cipta © 2026 Dzakwan Hafizh. **All rights reserved** — lihat [LICENSE](LICENSE). Kode belum
dirilis di bawah lisensi open source; pemilik dapat mengubahnya kapan saja.
