# Roadmap

> **Catatan (20 Des 2026):** tabel status di bawah lebih tua dari kenyataan. Shell
> Tauri 2 sudah ada, M8 sudah dikerjakan, dan build desktop + Android sudah berjalan
> (versi 0.9.0). Status terkini ada di [memory/08-status.md](memory/08-status.md).

| Fase | Isi | Status | Gerbang |
|---|---|---|---|
| **M0** | PRD, roadmap, backlog, asumsi, ADR | ✅ selesai | Dokumen ada, asumsi tercatat |
| **M1** | Design system, alur layar, prototipe Quick Add | 🟡 sebagian | Token warna/tipografi/spacing siap (CSS), alur Quick Add & onboarding jalan sebagai aplikasi nyata, bukan prototipe terpisah |
| **M2** | Fondasi: Vite + React + TS, util uang/tanggal/ID, skema + migrasi, seeder demo | 🟡 sebagian | `npm run dev:demo` membuka app dengan data demo ✅ · SQLite & shell Tauri ⛔ |
| **M3** | Akun, transaksi 3 tipe, transfer, riwayat, filter, undo, Quick Add, dashboard | ✅ selesai | Property test saldo ✅ · ≤ 4 aksi Quick Add ✅ (form tunggal) · 50.000 transaksi ⛔ belum diuji |
| **M4** | Kategori, budget, berulang, target, dana darurat | ✅ selesai | Tes simulasi waktu untuk tanggal 29/30/31 + kabisat ✅ |
| **M5** | Aset + valuasi, utang/piutang, kekayaan bersih | ✅ selesai | Tes return & net worth dengan hitungan manual ✅ |
| **M6** | Insight engine, laporan, auto-kategori, pengingat | 🟡 sebagian | 9 aturan insight bertes ✅ · auto-kategori & pengingat notifikasi ⛔ |
| **M7** | Kunci aplikasi, enkripsi DB, backup terenkripsi, restore, ekspor | 🟡 sebagian | PIN, mode privasi, backup AES-GCM, restore dengan pratinjau, CSV/JSON ✅ · SQLCipher ⛔ |
| **M8** | Poles UX, aksesibilitas, performa | ⛔ belum | Butuh browser nyata untuk audit kontras & keyboard |
| **M9** | Build desktop + Android, auto-update, rilis 1.0 | ⛔ belum | Butuh toolchain Tauri & kunci signing |

## Urutan kerja berikutnya (disarankan)

1. **Verifikasi build** di mesin pemilik: `npm install`, `npm run dev:demo`, `npm run build`. Kirim tangkapan layar untuk review visual.
2. **SQLite adapter**: buat `src-tauri/` (Tauri 2), pindahkan `loadDb/saveDb` ke `tauri-plugin-sql` memakai `db/schema.sql`, migrasi otomatis sebelum dibuka, backup file sebelum migrasi.
3. **M8**: audit keyboard/kontras, skeleton loading, uji 50.000 transaksi (seed besar).
4. **M9**: `tauri-action` untuk Windows/macOS/Linux, APK Android, updater, halaman rilis.
5. **v1.x**: import mutasi CSV, auto-kategori dari koreksi, OCR struk, multi-mata uang, sinkronisasi E2EE.
