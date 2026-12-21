# 09 — Panduan kontribusi dan troubleshooting

## Model branch

Sumber: `docs/BRANCHES.md` (catatan: dokumen itu masih menyebut `main` di v0.7.0 dan
packaging "ditahan"; kenyataannya `main` sudah di 0.9.0 dan build sudah jalan).

| Branch | Peran |
| --- | --- |
| `main` | rilis stabil, tiap rilis diberi tag `v0.x.y` |
| `develop` | integrasi harian |
| `feature/m7-sqlite` | rencana migrasi SQLite (masih kosong) |
| `feature/cloud-relay` | rencana relay lintas jaringan (masih kosong) |
| `feature/news-indicators` | rencana kartu indikator makro (masih kosong) |
| `feature/import-rekening` | rencana impor mutasi CSV (masih kosong) |
| `feature/packaging` | packaging desktop + Android (pekerjaannya langsung di `main`) |

Praktik yang terlihat di riwayat: perubahan kecil di-commit langsung ke `main` dengan
pesan bergaya conventional commit berbahasa Indonesia.

## Gaya commit

```
feat(backup): cadangan ber-checksum + snapshot lokal 0.9.0
fix(ui): tirai gelap, keyboard layar kunci, hub satu klik + inset HP
fix(hub): bundel resources + buang path verbatim; scrim terang, mask *, nominal 600
build(packaging): resource hub khusus Windows, APK turun ke 6.60 MB
docs(build): angka artefak final x64, arm64, dan APK 0.9.0
chore(android): scaffold android + csp lan 0.9.0
```

Scope yang pernah dipakai: `backup`, `ui`, `hub`, `android`, `packaging`, `build`,
`design`, `berita`, `news`, `docs`.

## Gate sebelum commit

Minimal:

```powershell
npm run typecheck
npm test
npm run build
```

Bila menyentuh UI/tata letak, jalankan juga server yang menyajikan `dist/`
(`npm run preview:web` di 5274 atau `npm run hub` di 5277) lalu:

```powershell
node tools/slop-check.mjs        # text kecil, kontras, kartu bersarang, heading, font share
node tools/mobile-shell-check.mjs
node tools/back-button-check.mjs
```

Bila menyentuh sinkronisasi/cadangan: `tools/sync-test.mjs`, `tools/pair-e2e.mjs`,
`tools/backup-e2e.mjs`. Bila menyentuh Rust: `npm run app:check` lalu build.

## Menambah field atau koleksi data

Urutannya penting — validator cadangan dan merge tidak otomatis tahu:

1. `src/domain/types.ts` — tambahkan field/tipe.
2. `src/data/db.ts` — naikkan `CURRENT_SCHEMA_VERSION`, tambah langkah `MIGRATIONS`
   (selalu maju; jangan mengubah langkah lama).
3. `src/domain/backupFile.ts` — bila koleksi baru: tambahkan ke `COLLECTIONS`,
   `countsOf`, dan aturan validasi.
4. `src/domain/merge.ts` — bila koleksi baru: tambahkan ke `COLLECTIONS` (kalau tidak,
   data tidak akan tersinkron).
5. `tests/` — tambahkan kasus; `tests/merge.test.ts` dan `tests/backup.test.ts`
   adalah tempat yang biasa menguji ini.
6. Perbarui dokumen ini dan `docs/DECISIONS.md` bila keputusan berubah.

## Aturan UI yang diperiksa alat

`tools/slop-check.mjs` (implementasi aturan Impeccable) menandai:

- teks < 11 px,
- kontras teks terhadap latar efektif di bawah ambang,
- permukaan bersarang (radius ≥ 12 + latar + border/bayangan, ≥ 160×56),
- lompatan heading (mis. h1 → h3),
- baris > 80 karakter,
- satu font mendominasi (sekarang 99,1% Instrument Sans / 0,9% Instrument Serif).

Token warna/tipografi ada di `:root` dan `[data-theme='dark']` di `src/styles.css`.
Tirai dialog memakai `--scrim` (jangan kembali ke `--ink`). Inset HP memakai
`--safe-top`/`--safe-bottom`; blok override-nya sengaja diletakkan di **akhir**
`styles.css` karena aturan `.topnav { padding: 12px 14px }` di breakpoint kecil
menimpa `padding-top` yang lebih awal.

## Troubleshooting

| Gejala | Penyebab | Solusi |
| --- | --- | --- |
| `no library targets found in package truefinace` saat build Android | crate hanya punya `main.rs` | `Cargo.toml` wajib punya `[lib]` `crate-type = ["staticlib","cdylib","rlib"]` dan `lib.rs` dengan `#[tauri::mobile_entry_point]` |
| Gradle: `Missing script: "tauri"` | Gradle memanggil `npm run tauri` | `package.json` harus punya `"tauri": "tauri"` |
| Hub gagal: `EISDIR: illegal operation on a directory, lstat 'C:'` | argumen skrip diberi path `\\?\C:\…` (verbatim) dari Tauri | sudah dibuang oleh `plain_path()` di `lib.rs`; jangan hapus fungsi itu |
| Dialog: "Berkas hub tidak ditemukan. Lokasi yang dicoba: …" | resource hub tidak ikut terbundel | build ulang dengan `tauri.windows.conf.json`; atau jalankan `npm run hub` manual di folder proyek |
| "Hub belum menjawab dalam 15 detik. Catatan terakhir dari hub: …" | hub crash saat mulai | baca `hub.log` di folder data (`%APPDATA%\id.truefinace.app\hub`) atau `server/data` |
| Gradle menolak Java: `Unsupported class file major version` / butuh Java 17 | `JAVA_HOME` menunjuk JRE 8 | set `JAVA_HOME` ke `.toolchain\jdk-17.0.21.1+2` hanya untuk proses build |
| `tools/e2e.mjs` gagal `ENOENT shots/…` | folder `shots/` belum ada | skrip sudah membuatnya (`mkdirSync`); kalau dihapus manual, jalankan ulang |
| Peramban menolak `localStorage` saat menguji dev server | origin tanpa izin penyimpanan | uji build `dist/` lewat `vite preview` atau hub (5277) |
| Daftar snapshot kosong di UI | snapshot harian dijalankan di `useEffect` | harus di inisialisasi `useState` (sudah diperbaiki; jaga agar tidak regresi) |
| Uji cadangan melihat berkas terenkripsi sebagai JSON rusak | dulu memeriksa `ciphertext` | envelope memakai field `data`; `looksEncrypted` dan `openBackup` memeriksa `data` |
| Dialog "Penyimpanan perangkat penuh…" | kuota `localStorage` habis | eviksi snapshot tertua sudah otomatis; pengguna perlu ekspor lalu hapus data lama |
| `git` mengubah `gradlew` jadi CRLF | autocrlf Windows | `.gitattributes` sudah memaksa `eol=lf` untuk `gradlew` dan `*.sh` |
| Uji desktop hub tidak menemukan tombol | data pengguna belum ada / terkunci | `desktop-hub-check.mjs` memakai profil WebView2 terpisah + data contoh |
| Perintah build gagal "access denied" di sesi otomatis | sandbox membatasi tulis proses non-Node di luar folder kerja | jalankan dengan eskalasi (gradle/cargo/git/keytool) |

## Berkas yang tidak boleh masuk repo

`.gitignore` mengecualikan: `node_modules/`, `dist/`, `src-tauri/target/`,
`*.jks`, `keystore.properties`, `server/data/`, `notes/`, `.toolchain/`,
`.chrome*/`, `shots/`, `src-tauri/gen/schemas/`, dan salinan resource hub di
`src-tauri/gen/android/app/src/main/assets/{server,src,dist}/`.

Sebelum commit, cek: `git status --porcelain` — tidak boleh ada keystore, data
transaksi, atau catatan pribadi yang ikut.
