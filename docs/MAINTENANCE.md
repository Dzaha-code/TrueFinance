# Perawatan

Panduan singkat untuk menjaga repo, rilis, dan data tetap sehat.

## Rutin

| Kapan | Apa |
|---|---|
| Setiap ubah kode | `npm run typecheck` dan `npm test` (CI juga menjalankannya) |
| Sebelum rilis | `npm run build`, `npm run smoke`, lalu uji onboarding + Quick Add + backup/restore |
| Menyentuh UI | Jalankan server yang menyajikan `dist/` lalu `node tools/e2e.mjs` dan `node tools/slop-check.mjs` |
| Bulanan | `npm outdated`, tinjau PR Dependabot, baca changelog React/Vite/Tauri |
| Perubahan skema data | Tambah langkah di `MIGRATIONS` (`src/data/db.ts`) + naikkan `CURRENT_SCHEMA_VERSION`, tulis tes migrasi |
| Perubahan arsitektur/status | Perbarui dokumen terkait + `docs/memory/` + `CHANGELOG.md` bagian `[Unreleased]` |

## Aturan migrasi data

1. Migrasi **maju saja**. Tidak ada rollback otomatis; pemulihan lewat backup/snapshot.
2. Setiap migrasi menaikkan `schemaVersion` tepat satu langkah dan harus tahan terhadap data lama
   yang belum punya field baru.
3. Sebelum migrasi dijalankan di aplikasi nyata (setelah SQLite aktif), salin berkas database ke
   `backup/pre-migrasi-<versi>.sqlite`.
4. Data dari versi lebih baru harus **ditolak** dengan pesan jelas, bukan ditebak.

## Menambah fitur

1. Tulis spec singkat di `docs/specs/<fitur>.md` (tujuan, alur, kriteria penerimaan, kasus tepi).
2. Logika uang masuk ke `src/domain/` sebagai fungsi murni; UI tidak menghitung.
3. Tambah tes sebelum menyentuh UI.
4. Perbarui `CHANGELOG.md` bagian `[Unreleased]`; catatan kerja harian tetap di `notes/` (lokal, di-ignore Git).
5. Perbarui dokumen yang terdampak (lihat [docs/README.md](README.md)).

## Checklist rilis

1. **Verifikasi**: `npm run typecheck && npm test && npm run smoke && npm run build`.
   Untuk perubahan UI/sinkronisasi, jalankan skrip `tools/` yang relevan.
2. **Naikkan versi** di semua tempat:
   - `package.json` (dan `package-lock.json` lewat `npm install --package-lock-only`);
   - `src-tauri/Cargo.toml` dan `src-tauri/tauri.conf.json`;
   - `src-tauri/gen/android/app/tauri.properties` (`versionName` + `versionCode` naik tiap rilis);
   - konstanta `VERSION` di `server/hub.mjs` dan `tools/mcp-server.mjs`.
3. **Changelog**: pindahkan isi `[Unreleased]` di `CHANGELOG.md` ke `## [x.y.z] — YYYY-MM-DD`.
4. **Commit & tag**:
   ```bash
   git add -A && git commit -m "chore(release): x.y.z"
   git tag -a vx.y.z -m "TrueFinace x.y.z"
   git push origin main --follow-tags
   ```
5. **Bangun artefak** (resep lengkap di [ANDROID.md](ANDROID.md)):
   ```powershell
   npx tauri build --bundles nsis
   npx tauri build --target aarch64-pc-windows-msvc --bundles nsis
   npx tauri android build --target aarch64
   ```
6. **Terbitkan rilis GitHub** berisi catatan perubahan, ukuran artefak, dan checksum SHA-256.

## Rencana pindah ke SQLite

Shell Tauri sudah ada (`src-tauri/`); yang belum adalah lapisan penyimpanannya.

1. Pasang `tauri-plugin-sql` (fitur sqlite) di `Cargo.toml` dan kapabilitasnya.
2. Ganti isi `src/data/db.ts`: `loadDb` → query tabel, `saveDb` → transaksi tulis; pertahankan
   antarmuka yang sama agar `store.tsx` tidak berubah.
3. Jalankan `db/schema.sql` pada instalasi baru; untuk data lama, tulis importer sekali pakai
   (JSON → INSERT) dengan verifikasi jumlah baris.
4. Aktifkan SQLCipher dengan kunci dari keychain OS, lalu uji restore dari backup lama.
5. Perbarui ADR-005/ADR-010 dan dokumen terkait.

## Jangan dilakukan

- Menyimpan nominal sebagai float atau string berformat.
- Menghitung saldo di komponen React.
- Menghapus transaksi secara keras (selalu soft delete agar undo dan sinkronisasi aman).
- Menambahkan dependensi > 50 KB tanpa mencatat alasannya di [DECISIONS.md](DECISIONS.md).
- Melonggarkan CSP atau capabilities Tauri tanpa alasan yang tercatat.
- Meng-commit `server/data/`, `notes/`, `keystore.properties`, `*.jks`, atau `.env`.
