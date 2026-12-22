# 08 — Status pekerjaan, known issues, risiko, roadmap

> Keadaan per **22 Desember 2026**, versi **0.9.0**. Dokumen status lain yang sudah
> diselaraskan: [docs/ROADMAP.md](../ROADMAP.md), [docs/BACKLOG.md](../BACKLOG.md),
> [docs/CHANGELOG.md](../../CHANGELOG.md).

## Yang sudah selesai dan terverifikasi

| Hal | Bukti |
| --- | --- |
| 68 tes unit lulus, 0 gagal | `npm test` |
| Typecheck bersih | `npm run typecheck` |
| CI menjalankan typecheck, test, smoke, build | `.github/workflows/ci.yml` |
| Benchmark 50.000 transaksi < 100 ms per operasi | `npm run perf` |
| Audit slop 0 temuan di 5 halaman, dua tema | `tools/slop-check.mjs` |
| e2e 13 tangkapan layar, 0 error konsol | `tools/e2e.mjs` |
| Cadangan/pemulihan 8/8 | `tools/backup-e2e.mjs` |
| Tombol back Android 6/6 | `tools/back-button-check.mjs` |
| Perbaikan UI (tirai gelap, keyboard kunci, hub) 11/11 | `tools/ui-fixes-check.mjs` |
| Tata letak HP 7/7 (390×844, 880×700) | `tools/mobile-shell-check.mjs` |
| Hub di exe hasil build 7/7 (menyalakan, kode, `/health`, pasangkan diri) | `tools/desktop-hub-check.mjs` |
| 25 tangkapan layar pilihan terarsip | `docs/screenshots/` |
| Windows x64: exe 5,93 MB + installer NSIS 1,93 MiB | `src-tauri/target/release/` |
| Windows ARM64: exe 5,20 MB + installer NSIS 1,78 MiB | `src-tauri/target/aarch64-pc-windows-msvc/release/` |
| Android: APK rilis 6,60 MB (V2, `CN=TrueFinace`) + AAB 4,27 MB | `src-tauri/gen/android/app/build/outputs/` |

## Yang belum dikerjakan / belum terbukti

| Hal | Kenapa penting |
| --- | --- |
| **Migrasi penyimpanan ke app-data/SQLite** | `localStorage` bisa dibersihkan WebView Android; ini risiko kehilangan data terbesar |
| **Uji di perangkat Android fisik** | APK sudah dibuat dan ditandatangani, tetapi belum dipasang/diuji di HP |
| **Uji lewat installer Windows** | NSIS sudah dibangun, tetapi belum dicoba memasang di mesin bersih |
| **Audit screen reader nyata (NVDA/TalkBack)** | belum pernah dijalankan |
| **Auto-update** | tidak ada `tauri-plugin-updater` |
| **Installer ARM64 dibangun ulang setelah pemindahan config resource** | ARM64 (22:03) dibuat sebelum `tauri.windows.conf.json` (22:10); isinya tetap membawa resource, sumber konfigurasi berbeda |
| **Audit UI dengan data 50.000 transaksi nyata** | benchmark domain lulus (`npm run perf`), tetapi daftar UI berisi 50.000 baris belum diaudit di peramban |
| **Backup otomatis berkala** | sekarang manual; hanya snapshot lokal yang otomatis |
| **i18n EN** | `settings.lang` ada, UI tetap Indonesia (lihat [01](01-ringkasan.md)) |
| **SQLCipher / enkripsi DB di disk** | belum; hanya berkas cadangan yang terenkripsi |

## Known issues

1. **APK debug tidak stabil ukurannya** — pernah 118 MB lalu 229 MB (ruang mati ±112 MB
   di dalam zip). Jalur rilis tidak terpengaruh. Jangan pakai APK debug untuk mengukur
   performa atau ukuran.
2. **Hub butuh Node.js 22.6+** di komputer. Tanpa itu tombol "Nyalakan hub" hanya bisa
   menampilkan pesan; pengguna harus memasang Node.
3. **Android tidak bisa menjadi hub** — tombol berubah menjadi "Salin perintah hub".
4. **Berita tanpa hub hanya Antara** — sumber lain diblokir CORS peramban.
5. **Antrean `mergeDb` bergantung jam perangkat.** Stempel waktu yang menang; jam
   perangkat yang salah bisa membuat perubahan lama mengalahkan yang baru.
6. **Sinkronisasi hanya saat aplikasi terbuka dan tab terlihat** (interval 8 dtk).
   Tidak ada push dari hub ke perangkat.
7. **`App.tsx` memuat banyak state sekaligus** (rute, quick add, toast, tour); layar
   kunci diuji lewat DOM, bukan unit test komponen.
8. **`.chrome-*` dan `.toolchain/`** memakan ruang di folder proyek (keduanya
   gitignored); boleh dihapus kapan saja karena dibuat ulang oleh `tools/`.

## Risiko

| Risiko | Dampak | Mitigasi yang sudah ada |
| --- | --- | --- |
| `localStorage` dibersihkan sistem | data hilang | snapshot harian, ekspor berkas, karantina |
| Keystore hilang | tidak bisa update aplikasi terpasang | keystore + sandi ada di `src-tauri/gen/android/` (gitignored) — **harus dicadangkan pemilik** |
| Kuota `localStorage` penuh (±5 MB) | transaksi terbaru gagal tersimpan | eviksi snapshot tertua, banner peringatan, ekspor |
| Hub di Wi‑Fi publik | orang lain bisa membaca `/api/state` bila punya token; `/api/news` & `/health` terbuka tanpa token | token Bearer + hash; `pair/start` hanya localhost; tidak ada TLS |
| Jam perangkat salah | urutan merge keliru | belum ada mitigasi |
| Dua penulis ke `server/data` (hub + MCP) | berkas saling timpa | keduanya memakai `withLock` (direktori `.lock`) dari `server/store.mjs`, jadi penulisan berurutan |

## Roadmap (urut prioritas yang masuk akal dari kode saat ini)

1. **Pindahkan persistensi ke app-data** (JSON berkas atau SQLite) — prasyarat utama
   Android produksi.
2. **Uji perangkat fisik** + perbaiki temuan (termasuk izin jaringan/cleartext).
3. **Auto-update & kebijakan `versionCode`** (naikkan tiap rilis; sekarang 9000).
4. **Validasi jam / versi logis** untuk merge, atau konflik eksplisit.
5. **Rilis artefak otomatis** dengan checksum SHA-256 (`tauri-action` / unggah manual).
6. **i18n EN** bila dibutuhkan (sekarang `lang` hanya untuk berita).
7. **Sinkronisasi latar** (push dari hub) atau interval adaptif.
8. **Aksesibilitas lanjutan**: audit NVDA/TalkBack nyata.
9. Fitur backlog yang belum ada: impor mutasi CSV, auto-kategori, OCR struk,
   multi-mata uang (lihat `docs/BACKLOG.md`).
