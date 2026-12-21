# 01 — Ringkasan: tujuan, MVP, fitur, batasan

## Apa ini

TrueFinace adalah aplikasi keuangan pribadi **local-first** untuk pengguna Indonesia.
Semua data tinggal di perangkat pengguna. Tidak ada akun cloud, tidak ada telemetri,
tidak ada pengiriman data ke internet — kecuali dua hal yang diminta pengguna sendiri:

1. **Hub** sinkronisasi di jaringan lokal (LAN/Wi‑Fi rumah) — dijalankan di komputer sendiri.
2. **Berita ekonomi** — RSS publik, baik langsung maupun lewat hub.

Filosofi yang terlihat di kode:

- Uang disimpan sebagai **integer rupiah** (`src/lib/money.ts`), tidak pernah float.
- Waktu disimpan sebagai **ISO lokal**, bukan UTC (ADR-004).
- Penghapusan transaksi memakai **soft delete** (`deletedAt`) supaya bisa disinkronkan dan diurungkan.
- Data yang gagal dibaca **dikarantina**, tidak dihapus (`src/data/db.ts`).

## Siapa penggunanya

Pemula yang baru mulai mencatat keuangan: butuh bahasa Indonesia, format Rp, dan
kategori bantu (kebutuhan/keinginan/tabungan). Panduan singkat (tour 13 langkah)
muncul setelah masuk pertama kali supaya aplikasi tidak terasa kosong.

## MVP yang benar-benar ada

MVP = lapisan web + shell Tauri yang bisa dipakai sehari-hari tanpa server.

| Area | Yang tersedia | Lokasi |
| --- | --- | --- |
| Beranda | total saldo, arus kas 7 hari, budget bulan ini, insight, transaksi terbaru | `src/views/Dashboard.tsx`, `src/domain/insights.ts` |
| Transaksi | catat pemasukan/pengeluaran/transfer, filter, cari, ubah, hapus (soft), urungkan | `src/views/Transaksi.tsx`, `src/components/QuickAdd.tsx` |
| Akun | akun tunai/bank/e-wallet/tabungan, institusi (bank & e-wallet), arsip | `src/views/Akun.tsx`, `src/data/institutions.ts` |
| Rencana | tab **Budget**, **Berulang**, **Target**, **Utang** | `src/views/Rencana.tsx`, `src/domain/budgets.ts`, `recurring.ts` |
| Aset | kelas aset, transaksi aset, valuasi, alokasi, laba sederhana, kekayaan bersih | `src/views/Aset.tsx`, `src/domain/assets.ts` |
| Laporan | ringkasan bulan, kategori, ekspor CSV | `src/views/Laporan.tsx`, `src/data/backup.ts` (`toCsv`) |
| Berita | 12 sumber RSS, filter cakupan (lokal/internasional) & bahasa (ID/EN) | `src/views/Berita.tsx`, `server/news.mjs` |
| Pengaturan | keamanan (PIN), sinkronisasi, data & cadangan, tentang | `src/views/Pengaturan.tsx` |
| Cadangan | ekspor JSON/CSV, ekspor terenkripsi, impor, snapshot lokal, karantina | `src/data/backup.ts`, `snapshots.ts`, `domain/backupFile.ts` |
| Sinkronisasi | hub LAN: pasangkan perangkat, tarik/dorong, gabung konflik | `server/hub.mjs`, `src/data/sync.ts`, `syncEngine.tsx` |
| Shell natif | Windows x64/ARM64, Android arm64; perintah `app_info`, `hub_status`, `hub_start` | `src-tauri/src/lib.rs` |

## Yang **tidak** ada (jangan diasumsikan)

Bukti: tidak ada kode untuk hal-hal berikut di repositori.

- **Akun pengguna / login cloud.** Tidak ada autentikasi pusat; identitas perangkat
  hanya token hub.
- **Koneksi bank / pembacaan mutasi otomatis.** Semua transaksi dimasukkan manual.
- **Multi-mata uang.** `formatRp` memakai `Intl.NumberFormat('id-ID')` dan awalan `Rp`.
- **Multi-pengguna dalam satu database.** Satu `Db` per perangkat; hub menggabungkan
  salinan, bukan memisahkan per pengguna.
- **SQLite.** `db/schema.sql` pernah disiapkan sebagai rencana, tetapi penyimpanan
  aktif tetap `localStorage` (ADR-005, ADR-010).
- **Auto-update.** Tidak ada `tauri-plugin-updater` di `Cargo.toml` maupun `package.json`.
- **Analitik/telemetri.** Satu-satunya kemunculan kata "telemetri" adalah teks UI di
  `src/views/Pengaturan.tsx`.
- **UI dua bahasa.** `settings.lang` ada di data (ikut tersinkron dan dipertahankan
  saat pulihkan), tetapi **tidak dibaca oleh tampilan mana pun**: Pengaturan hanya
  menampilkan chip statis "Bahasa Indonesia" (`src/views/Pengaturan.tsx:216`) dan
  tidak ada sakelar bahasa. Filter bahasa di Berita adalah state lokal tersendiri,
  bukan `settings.lang`.
- **Sinkronisasi lewat internet.** Hub hanya untuk LAN; tidak ada TLS di hub.

## Batasan yang perlu diketahui sejak awal

1. **Penyimpanan `localStorage`** — bisa dibersihkan WebView Android saat ruang
   menipis. Karena itu ada snapshot harian + ekspor berkas. Migrasi ke app-data
   (SQLite/berkas JSON) belum dikerjakan.
2. **Hub butuh Node.js** di komputer. Tombol "Nyalakan hub" menjalankan
   `server/hub.mjs`; tanpa Node, pengguna harus menyiapkannya sendiri.
3. **Hub tanpa enkripsi** — HTTP biasa di LAN. Jangan pakai di Wi‑Fi publik.
4. **Android tidak bisa menjadi hub.** HP hanya klien.
5. **Berita langsung dari peramban terbatas CORS** — hanya Antara yang bisa dibaca
   tanpa hub; sumber lain perlu hub sebagai perantara.
6. **Versi 0.9.0 belum diuji di perangkat fisik** maupun lewat audit screen reader.

Rincian status dan risiko ada di [08-status.md](08-status.md).
