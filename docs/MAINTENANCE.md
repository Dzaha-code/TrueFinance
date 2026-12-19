# Perawatan

## Rutin

| Kapan | Apa |
|---|---|
| Setiap ubah kode | `npm run typecheck` dan `npm test` |
| Sebelum rilis | `npm run build`, uji onboarding + Quick Add + backup/restore |
| Bulanan | `npm outdated`, baca changelog React/Vite |
| Perubahan skema data | Tambah entri `MIGRATIONS` di `src/data/db.ts` + naikkan `CURRENT_SCHEMA_VERSION`, tulis tes migrasi |

## Aturan migrasi

1. Migrasi **maju saja**. Tidak ada rollback otomatis; pemulihan lewat backup.
2. Setiap migrasi menaikkan `schemaVersion` tepat satu langkah dan harus idempoten terhadap data lama yang belum punya field baru.
3. Sebelum migrasi dijalankan di aplikasi nyata (setelah SQLite aktif), salin file database ke `backup/pre-migrasi-<versi>.sqlite`.
4. Data dari versi lebih baru harus **ditolak** dengan pesan jelas, bukan ditebak.

## Menambah fitur

1. Tulis spec singkat di `docs/specs/<fitur>.md` (tujuan, alur, kriteria penerimaan, kasus tepi).
2. Logika uang masuk ke `src/domain/` sebagai fungsi murni; UI tidak menghitung.
3. Tambah tes sebelum menyentuh UI.
4. Perbarui `CHANGELOG.md`; catatan kerja harian ditulis di `notes/` (lokal, tidak ikut repo).

## Rilis

```bash
npm run typecheck && npm test && npm run build
git tag v0.x.0
```

Setelah shell Tauri ada: `tauri build` untuk desktop, `tauri android build` untuk APK, lalu unggah ke halaman rilis beserta checksum SHA-256.

## Pindah ke SQLite (rencana)

1. Buat `src-tauri/`, pasang `tauri-plugin-sql` + `tauri-plugin-sql` feature sqlite.
2. Ganti isi `src/data/db.ts`: `loadDb` → query tabel, `saveDb` → transaksi tulis.
3. Jalankan `db/schema.sql` pada instalasi baru; untuk data lama, tulis importer sekali pakai (JSON → INSERT) dengan verifikasi jumlah baris.
4. Aktifkan SQLCipher, kunci dari keychain OS, dan uji restore dari backup lama.

## Jangan dilakukan

- Menyimpan nominal sebagai float atau string berformat.
- Menghitung saldo di komponen React.
- Menghapus transaksi secara keras (selalu soft delete agar undo dan migrasi aman).
- Menambahkan dependensi > 50 KB tanpa mencatat alasannya di `DECISIONS.md`.
