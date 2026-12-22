# TrueFinace

**Dompet, sekaligus kompas keuanganmu.** Aplikasi keuangan pribadi *local-first* untuk pemakai Indonesia:
mencatat pengeluaran di bawah 10 detik, menghitung saldo dari transaksi (bukan diketik manual), lalu
menunjukkan arah lewat catatan yang menjelaskan alasannya.

- **Data tinggal di perangkat.** Tanpa akun cloud, tanpa telemetri, tanpa analytics.
- **Uang selalu integer rupiah.** Tidak ada float untuk nominal.
- **Satu sumber kebenaran** untuk saldo: `src/domain/balances.ts`.
- **Target akhir:** Tauri 2 (desktop + Android). Repo ini berisi lapisan aplikasi React + TypeScript
  yang siap dibungkus, ditambah shell Tauri di `src-tauri/`.

![Beranda TrueFinace](docs/screenshots/01-beranda-terang.png)

## Daftar isi

- [Status](#status)
- [Dokumentasi untuk agen](#dokumentasi-untuk-agen)
- [Cara menjalankan](#cara-menjalankan)
- [Fitur](#fitur)
- [Sinkronisasi antarperangkat](#sinkronisasi-antarperangkat-opsional)
- [Server MCP untuk agen AI](#server-mcp-untuk-agen-ai-opsional)
- [Berita ekonomi](#berita-ekonomi-opsional)
- [Arsitektur](#arsitektur)
- [Pengujian](#pengujian)
- [Batasan yang jujur](#batasan-yang-jujur)
- [Peta jalan](#peta-jalan)

## Status

| | |
|---|---|
| Versi | **0.9.0** (lihat [CHANGELOG.md](CHANGELOG.md)) |
| Tahap | M0–M6 selesai · M7 (SQLite) sebagian · M8 (UX/desain) sebagian besar · **M9 (packaging) jalan** |
| Tes | **68 lulus**, 0 gagal (`npm test`) |
| Build | Vite ± 1,2 detik · JS 420 kB (126 kB gzip) + layar sambutan 40 kB (15 kB gzip) · CSS 44,5 kB (9,9 kB gzip) |
| Artefak | Windows x64: exe **5,93 MB** + installer NSIS **1,93 MiB** · Windows ARM64: exe **5,20 MB** + installer **1,78 MiB** · Android: APK **6,60 MB** (V2) + AAB **4,27 MB** |
| Verifikasi | 25 tangkapan layar di [`docs/screenshots`](docs/screenshots), 0 error console, 0 overflow di 390 px, 0 temuan audit slop |
| Belum dijalankan | Uji di perangkat Android fisik, audit screen reader dengan alat nyata |

Riwayat perubahan ada di [CHANGELOG.md](CHANGELOG.md) dan [docs/BACKUP.md](docs/BACKUP.md). Catatan kerja harian dan daftar tugas
manusia disimpan di `notes/` — folder itu sengaja tidak ikut repo.

## Dokumentasi untuk agen

Kalau kamu agen AI atau pengembang baru yang tidak punya konteks: mulai dari
[`docs/memory/README.md`](docs/memory/README.md). Isinya indeks sembilan dokumen
yang menjelaskan tujuan, arsitektur, data, alur, cara build, dependensi, keputusan,
status, dan troubleshooting — semuanya diverifikasi terhadap kode, bukan asumsi.

Ringkasan singkat: React 19 + TypeScript + Vite di dalam Tauri 2, data di
`localStorage` (JSON terversi), uji dengan `npm test` (68 kasus), sinkronisasi lewat
hub LAN Node (`server/hub.mjs`), build dengan `npx tauri build` dan
`npx tauri android build`.

## Cara menjalankan

```bash
npm install
npm run dev:demo        # aplikasi dengan data contoh (paling cepat untuk melihat semuanya)
```

| Perintah | Kegunaan |
|---|---|
| `npm run dev` | server pengembangan tanpa membuka browser |
| `npm run build` | build produksi ke `dist/` |
| `npm run preview:web` | menyajikan hasil build di `localhost:5274` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | 68 tes domain (money, saldo, budget, berulang, aset, insight, backup, merge) |
| `npm run smoke` | memeriksa data demo: saldo, insight |
| `npm run perf` | 50.000 transaksi, target < 100 ms per operasi |
| `npm run hub` | hub sinkronisasi lokal + menyajikan `dist/` untuk HP |
| `npm run mcp` | server MCP stdio untuk opencode / Hermes |
| `npm run mcp:demo` | contoh percakapan MCP yang bisa dibaca manusia |

Butuh Node 22 (dipakai untuk `--experimental-strip-types` pada tes dan tool).

## Fitur

| Bagian | Isi |
|---|---|
| **Sambutan** | latar ASCII bergerak (`GradientASCII`), judul `ASCIIText`, tagline jatuh (`FallingText`) — semua komponen lokal, tanpa CDN |
| **Onboarding** | 4 langkah, bisa dilewati; banyak akun sekaligus (bank/e-wallet Indonesia), saldo boleh kosong; kategori bisa dicentang & ditambah; opsi "coba dengan data contoh" |
| **Beranda** | bento 12 kolom: total saldo + strip akun, pemasukan/pengeluaran + sparkline 7 hari, sorotan "yang ditabung", arus kas 7 hari, budget, catatan, transaksi terbaru |
| **Quick Add** | parser `50rb`, `1,5jt`, `2jt500`, `1.500.000`; chip kategori favorit; pintasan `Ctrl/Cmd+N`; simpan & tambah lagi; buat akun tujuan transfer langsung dari form |
| **Transaksi** | grup per hari + subtotal, pencarian, filter tipe, ubah/duplikat/hapus dengan undo |
| **Akun** | saldo dihitung dari transaksi, arsip (bukan hapus keras), 4 digit terakhir, email/username, monogram bank & e-wallet |
| **Rencana** | tab Budget / Berulang / Target / Utang; kategori bisa ditambah; budget + template 50-30-20 & saran dari riwayat; transaksi berulang (auto/konfirmasi, susul yang terlewat); target & dana darurat dengan input langsung; utang dua arah + arsip tahun → bulan → tanggal |
| **Aset** | aset + valuasi berkala, grafik nilai per aset, alokasi, untung/rugi, kekayaan bersih |
| **Laporan** | ringkasan bulanan, tren 6 bulan, kategori, ekspor CSV |
| **Pengaturan** | tema terang/gelap, mode privasi scramble (`Rp ★.#≠☆.≠☆★`), PIN, backup terenkripsi, pulihan cepat (6 snapshot), pulihkan, reset, sinkronisasi |
| **Panduan** | 12 langkah dengan sorotan elemen, navigasi keyboard, bisa dibuka lagi kapan saja; tidak pernah mengubah data pengguna |

<p align="center">
  <img src="docs/screenshots/02-beranda-gelap.png" width="49%" alt="Beranda tema gelap" />
  <img src="docs/screenshots/03-mobile-390.png" width="30%" alt="Tampilan HP 390 px" />
</p>

## Sinkronisasi antarperangkat (opsional)

Local-first tetap dipegang: titik temunya **hub** yang berjalan di komputermu sendiri, bukan server orang lain.

```
HP (browser)  ──Wi-Fi──▶  Hub di komputer  ◀──Wi-Fi──  Laptop
                              └── server/data/db.json  (satu berkas)
```

1. Di aplikasi desktop: **Pengaturan → Sinkronisasi → Nyalakan hub**. Aplikasi menjalankan
   hub sendiri (tanpa terminal) lalu menampilkan alamat LAN dan **kode 6 angka**.
   Tanpa aplikasi desktop, jalankan `npm run hub` — terminal menampilkan hal yang sama.
2. Buka `http://<ip-komputer>:5277` di HP (hub sekaligus menyajikan aplikasi).
3. **Pengaturan → Sinkronisasi** → isi alamat + kode → **Pasangkan perangkat**.
4. Perangkat berikutnya: **Kode perangkat baru** di perangkat yang sudah tersambung.

Kode hanya sekali per perangkat; setelah itu token tersimpan dan sinkronisasi berjalan otomatis
(tarik tiap 8 detik saat aplikasi aktif, dorong ±1 detik setelah ada perubahan). Penggabungan
dilakukan per `id`: `updatedAt` terbaru menang, tie-break deterministik, soft delete ikut tersinkron.
Tema, mode privasi, dan PIN **tidak** ikut — itu milik masing-masing perangkat.

Detail, aturan konflik, dan keamanannya: [docs/SYNC.md](docs/SYNC.md) · keputusan: ADR-016.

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

Halaman **Berita** menarik RSS publik (CNBC Indonesia, Kontan, Antara, Katadata, Tempo) lewat hub —
tanpa kunci API, tanpa layanan perantara. Chip filter per media, muat bertahap, cache 5 menit.
Detail dan batasannya: [docs/NEWS.md](docs/NEWS.md).

<p align="center">
  <img src="docs/screenshots/20-berita.png" width="70%" alt="Halaman berita" />
</p>

## Arsitektur

```
src/
  App.tsx        shell: rail, panel, top nav, routing hash, kunci aplikasi, transisi halaman
  components/    ui.tsx (ikon, sheet, toast, Money, privasi), QuickAdd, Tour, SyncCard, reactbits/
  data/          db.ts (skema + migrasi), store.tsx (aksi), sync.ts + syncEngine.tsx, backup.ts, seed.ts
  domain/        fungsi murni: balances, budgets, recurring, assets, insights, scan, merge
  lib/           money.ts, date.ts, ids.ts, crypto.ts
  views/         Dashboard, Transaksi, Akun, Rencana, Aset, Laporan, Berita, Pengaturan, Onboarding, Welcome
server/          hub.mjs (HTTP + pair + sync + news), store.mjs (berkas + lock), news.mjs (RSS)
tools/           mcp-server.mjs, skrip uji (sync, mcp, pair, news), screenshot
tests/           runner Node --experimental-strip-types + 54 tes
db/schema.sql    skema SQLite target untuk M7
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
[docs/DESIGN-STANDARDS.md](docs/DESIGN-STANDARDS.md).

Penjelasan lebih dalam: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · keputusan teknis:
[docs/DECISIONS.md](docs/DECISIONS.md) (ADR-001…ADR-017).

## Pengujian

```bash
npm test                              # 54 tes domain
node --experimental-strip-types tools/sync-test.mjs   # hub: pair, gabung, 401 untuk token/kode palsu
node --experimental-strip-types tools/mcp-test.mjs    # MCP: handshake, 5 tool, tulis transaksi
node --experimental-strip-types tools/pair-e2e.mjs    # pasangkan lewat UI, data tetap utuh
node --experimental-strip-types tools/news-test.mjs   # RSS: 5 sumber, cache, filter
node tools/e2e.mjs                    # tangkapan layar + smoke seluruh halaman (butuh preview)
```

Tes tidak memakai bundler: runner kecil sendiri di `tests/assert.ts` + `--experimental-strip-types`,
supaya `domain/` benar-benar bebas dari React. Ada satu *property test* untuk invarian
"jumlah saldo semua akun = total kekayaan tunai".

## Batasan yang jujur

- Penyimpanan masih **JSON terversi di localStorage**; `db/schema.sql` sudah disiapkan untuk SQLite
  tetapi belum diaktifkan karena harus diuji bersama backup/restore (M7). Di Android, `localStorage`
  bisa dibersihkan sistem saat penyimpanan menipis — ini alasan utama migrasi ke app-data mendesak.
- **APK dan exe sudah dibangun**, tetapi belum dicoba di perangkat fisik maupun lewat installer
  (MSI/NSIS). Ukuran dan resep build: [docs/ANDROID.md](docs/ANDROID.md).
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
| M0–M6 | fondasi domain, data, UI inti, backup, insight | selesai |
| M7 | SQLite + SQLCipher, impor sekali jalan dari JSON | sebagian |
| M8 | desain bento, animasi, panduan, aksesibilitas dasar | sebagian besar |
| M9 | packaging desktop + Android, auto-update | sebagian (exe + APK jadi, auto-update belum) |
| lanjutan | relay cloud opsional (E2E), indikator ekonomi, impor rekening | belum |

Rincian per milestone: [docs/ROADMAP.md](docs/ROADMAP.md) · daftar tugas:
[docs/BACKLOG.md](docs/BACKLOG.md).

## Lisensi

Belum ditetapkan. Anggap **all rights reserved** sampai pemilik memilih lisensi
(MIT/Apache-2.0/GPL) — lihat catatan di [docs/BRANCHES.md](docs/BRANCHES.md).
#   T r u e F i n a n c e  
 