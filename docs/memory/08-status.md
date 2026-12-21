# 08 — Status pekerjaan, known issues, risiko, roadmap

> Keadaan per **19 Des 2026**, commit `beb5e12`, versi **0.9.0**.
> `docs/ROADMAP.md` dan `docs/BACKLOG.md` **lebih tua dari kenyataan** (masih menandai
> shell Tauri dan build sebagai ⛔). Gunakan dokumen ini untuk status terkini.

## Yang sudah selesai dan terverifikasi

| Hal | Bukti |
| --- | --- |
| 68 tes unit lulus, 0 gagal | `npm test` |
| Typecheck bersih | `npm run typecheck` |
| Audit slop 0 temuan di 5 halaman, dua tema | `tools/slop-check.mjs` |
| e2e 13 tangkapan layar, 0 error konsol | `tools/e2e.mjs` |
| Cadangan/pemulihan 8/8 | `tools/backup-e2e.mjs` |
| Tombol back Android 6/6 | `tools/back-button-check.mjs` |
| Perbaikan UI (tirai gelap, keyboard kunci, hub) 11/11 | `tools/ui-fixes-check.mjs` |
| Tata letak HP 7/7 (390×844, 880×700) | `tools/mobile-shell-check.mjs` |
| Hub di exe hasil build 7/7 (menyalakan, kode, `/health`, pasangkan diri) | `tools/desktop-hub-check.mjs` |
| Windows x64: exe 5,93 MB + installer NSIS 1,93 MiB | `src-tauri/target/release/` |
| Windows ARM64: exe 5,20 MB + installer NSIS 1,78 MiB | `src-tauri/target/aarch64-pc-windows-msvc/release/` |
| Android: APK rilis 6,60 MB (V2, `CN=TrueFinace`) + AAB 4,27 MB | `src-tauri/gen/android/app/build/outputs/` |

## Yang belum dikerjakan / belum terbukti

| Hal | Kenapa penting |
| --- | --- |
| **Migrasi penyimpanan ke app-data/SQLite** | `localStorage` bisa dibersihkan WebView Android; ini risiko kehilangan data terbesar |
| **Uji di perangkat Android fisik** | APK sudah dibuat dan ditandatangani, tetapi belum dipasang/diuji di HP |
| **Audit screen reader nyata (NVDA/TalkBack)** | belum pernah dijalankan |
| **Auto-update** | tidak ada `tauri-plugin-updater` |
| **Installer ARM64 dibangun ulang setelah pemindahan config resource** | ARM64 (15:03) dibuat sebelum `tauri.windows.conf.json` (15:18); isinya tetap membawa resource, hanya sumber konfigurasi berbeda |
| **Backup otomatis berkala** | sekarang manual; hanya snapshot lokal yang otomatis |
| **i18n EN** | `settings.lang` ada, UI tetap Indonesia (lihat [01](01-ringkasan.md)) |
| **CI** | tidak ada pipeline; semua skrip dijalankan manual |
| **Uji 50.000 transaksi** | belum pernah dijalankan |
| **SQLCipher / enkripsi DB di disk** | belum; hanya berkas cadangan yang terenkripsi |

## Known issues

1. **APK debug tidak stabil ukurannya** — pernah 118 MB lalu 229 MB (ruang mati ±112 MB
   di dalam zip). Jalur rilis tidak terpengaruh. Jangan pakai APK debug untuk mengukur
   performa atau ukuran.
2. **Hub butuh Node.js 22+** di komputer. Tanpa itu tombol "Nyalakan hub" hanya bisa
   menampilkan pesan; pengguna harus memasang Node.
3. **Android tidak bisa menjadi hub** — tombol berubah menjadi "Salin perintah hub".
4. **Berita tanpa hub hanya Antara** — sumber lain diblokir CORS peramban.
5. **Antrean `mergeDb` bergantung jam perangkat.** Stempel waktu yang menang; jam
   perangkat yang salah bisa membuat perubahan lama mengalahkan yang baru.
6. **Sinkronisasi hanya saat aplikasi terbuka dan tab terlihat** (interval 8 dtk).
   Tidak ada push dari hub ke perangkat.
7. **`App.tsx` memuat banyak state sekaligus** (rute, quick add, toast, tour); layar
   kunci diuji lewat DOM, bukan unit test komponen.
8. **`docs/ROADMAP.md` dan `docs/BACKLOG.md` basi** — lihat catatan di atas.
9. **`.chrome-*` dan `.toolchain/`** memakan ruang di folder proyek (keduanya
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
5. **CI**: `typecheck`, `test`, `build`, plus skrip `tools/` yang tidak butuh Chrome.
6. **i18n EN** bila dibutuhkan (sekarang `lang` hanya untuk berita).
7. **Sinkronisasi latar** (push dari hub) atau interval adaptif.
8. Fitur backlog yang belum ada: impor mutasi CSV, auto-kategori, OCR struk,
   multi-mata uang (lihat `docs/BACKLOG.md` untuk daftar niat).
