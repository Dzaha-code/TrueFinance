# Panduan Kontribusi

Terima kasih sudah tertarik membantu TrueFinace. Proyek ini adalah aplikasi keuangan pribadi
*local-first* untuk pengguna Indonesia; karena itu kontribusi dinilai dari dua hal utama:
**kebenaran angka** dan **kejelasan bagi pengguna**.

Dokumen ini menjelaskan cara menyiapkan lingkungan, alur kerja Git, standar kode, dan daftar
pemeriksaan sebelum mengirim perubahan. Aturan teknis yang lebih dalam ada di
[docs/memory/09-kontribusi.md](docs/memory/09-kontribusi.md).

## 1. Menyiapkan lingkungan

Prasyarat minimum untuk menjalankan aplikasi web dan tes:

| Alat | Versi | Catatan |
|---|---|---|
| Node.js | **≥ 22.6** (disarankan 22 LTS atau 24) | dipakai `--experimental-strip-types` pada tes dan tool |
| npm | ≥ 10 | |

Untuk build desktop/Android diperlukan Rust, JDK 17, Android SDK, dan NDK. Resep lengkapnya ada
di [docs/ANDROID.md](docs/ANDROID.md).

```bash
npm install
npm run dev:demo        # buka aplikasi dengan data contoh
```

## 2. Perintah penting

| Perintah | Kegunaan |
|---|---|
| `npm run dev` / `npm run dev:demo` | server pengembangan (port 5273) |
| `npm run build` | typecheck + build produksi ke `dist/` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | 68 tes domain (runner Node bawaan) |
| `npm run smoke` | pemeriksaan cepat data contoh |
| `npm run perf` | benchmark 50.000 transaksi |
| `npm run hub` | menjalankan hub sinkronisasi lokal (port 5277) |

Daftar skrip lain ada di `package.json` dan [README.md](README.md#pengujian--kualitas).

## 3. Alur kerja Git

Repo memakai model sederhana: `main` selalu dapat dirilis dan setiap rilis diberi tag `v0.x.y`.
Detail lengkap ada di [docs/BRANCHES.md](docs/BRANCHES.md).

1. Buat branch berumur pendek dari `main` dengan nama yang menjelaskan maksudnya:
   `feat/nama-fitur`, `fix/masalah`, `docs/bagian`, atau `chore/pekerjaan`.
2. Kerjakan satu tujuan per branch.
3. Jalankan pemeriksaan wajib (bagian 5) sebelum commit.
4. Buat pull request ke `main` dengan mengisi template PR.
5. Gabungkan setelah CI hijau; hapus branch setelahnya.

### Gaya pesan commit

Gunakan [Conventional Commits](https://www.conventionalcommits.org/id/v1.0.0/) dengan deskripsi
Bahasa Indonesia yang ringkas. Scope yang lazim: `ui`, `domain`, `backup`, `sync`, `hub`, `news`,
`android`, `packaging`, `docs`, `ci`.

```
feat(backup): cadangan ber-checksum + snapshot lokal 0.9.0
fix(ui): tirai gelap, keyboard layar kunci, hub satu klik + inset HP
docs(arsitektur): perbarui catatan CSP dan alur hub
```

## 4. Standar kode

- **TypeScript strict.** Jangan menambah `any` tanpa alasan yang dijelaskan di PR.
- **Logika uang adalah fungsi murni** di `src/domain/` — bebas React, DOM, `localStorage`, dan
  `fetch`, sehingga bisa dites di Node tanpa bundler. UI tidak menghitung saldo.
- **Nominal selalu integer rupiah.** Jangan memakai float atau string berformat untuk uang.
- **Saldo dihitung dari transaksi**, bukan disimpan sebagai kolom yang bisa melenceng.
- **Semua penulisan state lewat `mutate()`** di `src/data/store.tsx`; komponen tidak menulis
  `localStorage` langsung.
- **Teks UI Bahasa Indonesia** yang sederhana, tanpa jargon dan tanpa menghakimi.
- **CSS tanpa framework**: pakai token di `src/styles.css` (`:root` dan `[data-theme='dark']`).
  Ikuti [docs/DESIGN-STANDARDS.md](docs/DESIGN-STANDARDS.md).
- **Tidak ada dependensi baru tanpa alasan.** Catat keputusan penting di
  [docs/DECISIONS.md](docs/DECISIONS.md) (ADR).

### Menambah field atau koleksi data

Urutannya penting karena validator cadangan dan mesin sinkronisasi tidak otomatis mengenal data baru:

1. `src/domain/types.ts` — tambahkan tipe.
2. `src/data/db.ts` — naikkan `CURRENT_SCHEMA_VERSION` dan tambah langkah di `MIGRATIONS`
   (migrasi selalu maju; jangan mengubah langkah lama).
3. `src/domain/backupFile.ts` — daftarkan koleksi di `COLLECTIONS`, `countsOf`, dan validasinya.
4. `src/domain/merge.ts` — daftarkan koleksi di `COLLECTIONS` agar ikut tersinkron.
5. `tests/` — tambahkan kasus uji, lalu perbarui dokumentasi terkait.

## 5. Pemeriksaan sebelum commit

Wajib (juga dijalankan CI di `.github/workflows/ci.yml`):

```bash
npm run typecheck
npm test
npm run build
```

Bila menyentuh UI atau tata letak, jalankan server yang menyajikan `dist/`
(`npm run preview:web` atau `npm run hub`) lalu jalankan skrip verifikasi yang relevan di `tools/`
(lihat [docs/memory/05-pengembangan.md](docs/memory/05-pengembangan.md)). Bila menyentuh
sinkronisasi atau cadangan, jalankan `npm run test:sync` dan `npm run test:backup`.

## 6. Dokumentasi dan changelog

- Perubahan perilaku dicatat di bagian `[Unreleased]` pada [CHANGELOG.md](CHANGELOG.md).
- Dokumen yang terdampak diperbarui dalam PR yang sama (termasuk `docs/memory/` bila arsitektur,
  data, atau status berubah).
- Jangan menulis fitur yang belum ada sebagai fitur selesai. Sebutkan yang belum diverifikasi.
- Jangan pernah menempelkan data keuangan pribadi, token hub, keystore, atau berkas cadangan asli
  di issue, PR, atau commit.

## 7. Melaporkan bug dan kerentanan

- Bug dan usulan fitur: gunakan template issue di GitHub.
- Kerentanan keamanan: **jangan** buka issue publik; ikuti [SECURITY.md](SECURITY.md).

Dengan berkontribusi, kamu setuju untuk mematuhi [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) dan
memahami bahwa kode menjadi bagian dari proyek berlisensi perorangan — lihat [LICENSE](LICENSE).
