# Model branch

Repo memakai model sederhana yang muat untuk satu pengembang:

```
main ─────────●─────────────●──────────▶  rilis stabil (setiap commit di-tag v0.x.y)
               \           /
develop ────────●──●──●───●────────────▶  integrasi; tujuan semua pull request
                 \   \
                  \   ●── feature/news-indicators
                   ●────── feature/m7-sqlite
```

## Branch yang tersedia

| Branch | Tujuan | Isi sekarang |
|---|---|---|
| `main` | Rilis stabil. Hanya menerima merge dari `release/*` atau `hotfix/*`. | v0.7.0, siap direview |
| `develop` | Integrasi harian. Semua pekerjaan berkumpul di sini sebelum rilis. | sama dengan `main` saat branch dibuat |
| `feature/m7-sqlite` | Migrasi penyimpanan JSON → SQLite + SQLCipher, impor sekali jalan, backup/restore diuji bersama | kosong — hanya titik mulai |
| `feature/cloud-relay` | Sinkronisasi lintas jaringan: relay opsional, payload terenkripsi, kunci dari passphrase | kosong |
| `feature/news-indicators` | Kartu indikator makro (BI rate, inflasi, kurs USD/IDR) di halaman Berita | kosong |
| `feature/import-rekening` | Impor mutasi rekening bank (CSV) + pencocokan kategori | kosong |
| `feature/packaging` | Installer desktop + APK Android + auto-update (**ditahan** atas permintaan pemilik) | kosong |

Branch `feature/*` sengaja dibuat pada commit yang sama dengan `develop`: isinya belum ada,
yang disiapkan adalah **titik mulai** dan lingkup kerjanya. Cara memakainya:

```bash
git switch feature/m7-sqlite
# kerjakan di sini, commit, lalu:
git push -u origin feature/m7-sqlite
```

## Aturan singkat

1. Satu branch = satu tujuan. Jangan campur migrasi database dengan perubahan desain.
2. `npm run typecheck && npm test` wajib lulus sebelum push (CI juga menjalankannya).
3. Nomor versi di `package.json` dinaikkan saat merge ke `main`, disertai entri `CHANGELOG.md`.
4. Perubahan yang mengubah perilaku data (skema, migrasi, sinkronisasi) wajib menambah tes.
5. `CHANGELOG.md` diperbarui jujur: sebutkan yang **belum** diverifikasi.

## Lisensi

Belum ada berkas `LICENSE`. Sampai pemilik memilih (MIT, Apache-2.0, atau GPL-3.0), hak cipta
tetap di pemilik dan repo diperlakukan *all rights reserved*. Menambahkan `LICENSE` adalah
satu commit terpisah di `main`.
