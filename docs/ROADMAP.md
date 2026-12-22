# Roadmap

Status per **22 Desember 2026**, versi aplikasi **0.9.0**.

Legenda: ✅ selesai · 🟡 sebagian · ⛔ belum

| Fase | Isi | Status | Bukti / gerbang |
|---|---|---|---|
| **M0** | PRD, roadmap, backlog, asumsi, ADR | ✅ selesai | Dokumen produk dan 18 ADR tersedia |
| **M1** | Design system, alur layar, prototipe Quick Add | ✅ selesai | Token warna/tipografi/spacing di `src/styles.css`; Quick Add & onboarding berjalan sebagai aplikasi nyata |
| **M2** | Fondasi: Vite + React + TS, util uang/tanggal/ID, skema + migrasi, seeder demo | ✅ selesai | `npm run dev:demo` membuka aplikasi dengan data contoh (`src/data/seed.ts`, `src/data/db.ts`); SQLite dipindahkan ke M7 |
| **M3** | Akun, transaksi 3 tipe, transfer, riwayat, filter, undo, Quick Add, dashboard | ✅ selesai | Property test saldo; benchmark 50.000 transaksi (`npm run perf`) — semua operasi < 50 ms |
| **M4** | Kategori, budget, berulang, target, dana darurat | ✅ selesai | Tes simulasi tanggal 29/30/31 + kabisat |
| **M5** | Aset + valuasi, utang/piutang, kekayaan bersih | ✅ selesai | Tes return & net worth dengan hitungan manual |
| **M6** | Insight engine, laporan, auto-kategori, pengingat | 🟡 sebagian | 9 aturan insight, laporan bulanan/tren 6 bulan, ekspor CSV selesai · auto-kategori & notifikasi pengingat ⛔ |
| **M7** | Kunci aplikasi, enkripsi DB, backup terenkripsi, restore, ekspor | 🟡 sebagian | PIN, mode privasi, backup AES-GCM ber-checksum, snapshot lokal, pulihkan dengan pratinjau, CSV/JSON ✅ · SQLite + SQLCipher ⛔ |
| **M8** | Poles UX, aksesibilitas, performa | 🟡 sebagian besar | Desain bento, panduan 13 langkah, audit slop 0 temuan (dua tema), kontras 23/23, overflow 0 px di 390 px, tombol back Android ✅ · audit pembaca layar nyata & uji perangkat fisik ⛔ |
| **M9** | Build desktop + Android, auto-update, rilis 1.0 | 🟡 sebagian | Windows x64 & ARM64 (exe + installer NSIS), Android APK bertanda tangan V2 + AAB ✅ · auto-update, uji perangkat fisik, dan rilis 1.0 ⛔ |

## Rencana lanjutan (v1.x)

| Topik | Status | Catatan |
|---|---|---|
| Migrasi penyimpanan ke app-data / SQLite + SQLCipher | ⛔ | Prioritas utama — prasyarat Android produksi ([MAINTENANCE.md](MAINTENANCE.md)) |
| Uji perangkat fisik & audit pembaca layar | ⛔ | APK & installer sudah dibangun tetapi belum diuji di perangkat |
| Auto-update + kebijakan `versionCode` | ⛔ | Belum ada `tauri-plugin-updater` |
| Sinkronisasi lintas jaringan (E2EE) | ⛔ | Rencana & SQL tersedia di [CLOUD-SYNC.md](CLOUD-SYNC.md) |
| Impor mutasi rekening (CSV) + pencocokan kategori | ⛔ | Backlog US-19 |
| Auto-kategori dari kebiasaan | ⛔ | Backlog US-18 |
| Indikator makro (BI rate, inflasi, kurs) di Berita | ⛔ | Butuh sumber data terstruktur selain RSS |
| i18n English | ⛔ | `settings.lang` sudah ada; UI masih Bahasa Indonesia |

## Urutan kerja berikutnya (disarankan)

1. **Persistensi app-data**: pindahkan `loadDb`/`saveDb` ke penyimpanan berkas aplikasi atau SQLite
   (skema tersedia di `db/schema.sql`), lengkap dengan uji migrasi + backup/restore.
2. **Uji perangkat fisik**: pasang APK rilis dan installer Windows, perbaiki temuan (termasuk izin
   jaringan dan `versionCode`).
3. **Auto-update & rilis artefak**: `tauri-action` / unggah artefak dengan checksum SHA-256.
4. **Ketahanan sinkronisasi**: validasi jam perangkat atau konflik eksplisit, lalu tombstone untuk
   budget/target/utang yang dihapus permanen.
5. **Aksesibilitas lanjutan**: audit NVDA/TalkBack nyata dan perbaikan temuan.
6. **v1.x**: impor mutasi CSV, auto-kategori dari koreksi, OCR struk, multi-mata uang, relay cloud E2EE.

Lihat [BACKLOG.md](BACKLOG.md) untuk daftar cerita dan tugas teknis beserta statusnya, dan
[memory/08-status.md](memory/08-status.md) untuk status terperinci beserta risikonya.
