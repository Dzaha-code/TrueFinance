# 02 — Arsitektur dan struktur proyek

## Bentuk keseluruhan

```
┌──────────────────────────────────────────────────────────────┐
│ Shell Tauri 2 (Rust)                                         │
│  src-tauri/src/lib.rs  →  app_info / hub_status / hub_start   │
│  memuat dist/ lewat custom protocol                          │
└───────────────┬──────────────────────────────────────────────┘
                │ WebView (Chromium/WebView2)
┌───────────────▼──────────────────────────────────────────────┐
│ Aplikasi web (React 19 + TS)                                 │
│  views/ ──► data/store.tsx ──► data/db.ts ──► localStorage    │
│    │              │                                          │
│    │              ├─► data/snapshots.ts (snapshot lokal)      │
│    │              └─► data/syncEngine.tsx ──► data/sync.ts    │
│    └─► domain/* (fungsi murni: uang, saldo, budget, gabung)   │
└───────────────┬──────────────────────────────────────────────┘
                │ HTTP (LAN, http://<ip>:5277)
┌───────────────▼──────────────────────────────────────────────┐
│ Hub Node.js (server/hub.mjs)                                 │
│  /health · /api/pair/* · /api/state · /api/devices · /api/news│
│  data: server/data/*.json atau %APPDATA%\<id>\hub (terpasang) │
└──────────────────────────────────────────────────────────────┘
```

Tidak ada backend pusat. Hub adalah proses Node terpisah yang bisa dijalankan
manual (`npm run hub`) atau oleh aplikasi desktop lewat `hub_start`.

## Aturan lapisan

| Lapisan | Boleh bergantung pada | Tidak boleh |
| --- | --- | --- |
| `src/domain/*` | hanya tipe dan fungsi murni | React, DOM, `localStorage`, `fetch` |
| `src/data/*` | `domain`, `lib`, `localStorage`, `fetch` | komponen React (kecuali `store.tsx` yang memang context) |
| `src/components`, `src/views` | semua di atas | menulis `localStorage` langsung (kecuali `sync.ts`/`db.ts`) |
| `server/*` | Node API, modul `src/domain` lewat `--experimental-strip-types` | React/DOM |
| `src-tauri/*` | Rust + Tauri | logika bisnis (hanya menjalankan/menanyakan status) |

## Struktur folder

```
TrueFinace/
├─ index.html                 # entri Vite
├─ package.json               # skrip & dependensi (versi 0.9.0)
├─ tsconfig.json              # strict, noEmit, moduleResolution bundler
├─ vite.config.ts             # base './', define __APP_VERSION__
├─ README.md                  # ringkasan + daftar isi
├─ CHANGELOG.md               # catatan rilis
├─ src/
│  ├─ main.tsx                # createRoot, impor styles.css
│  ├─ App.tsx                 # provider, shell, router hash, pintasan kunci, Layar Kunci
│  ├─ globals.d.ts            # deklarasi __APP_VERSION__
│  ├─ styles.css              # token desain + seluruh komponen (satu berkas)
│  ├─ lib/                    # utilitas tanpa state
│  │  ├─ money.ts             # format & parse rupiah integer
│  │  ├─ date.ts              # ISO lokal, label bulan/hari Indonesia
│  │  ├─ ids.ts               # uid() + seededRandom untuk data contoh
│  │  ├─ crypto.ts            # PIN SHA-256+salt, PBKDF2+AES-GCM untuk backup
│  │  ├─ color.ts             # kontras & pemilihan warna teks on-brand
│  │  ├─ rss.ts               # parse RSS/Atom → RssItem
│  │  └─ hub.ts               # jembatan ke perintah Rust (invoke)
│  ├─ domain/                 # fungsi murni, diuji unit
│  │  ├─ types.ts             # seluruh bentuk data (Db, Tx, Account, …)
│  │  ├─ balances.ts          # saldo akun, total bulan, kekayaan bersih
│  │  ├─ budgets.ts           # status budget, sisa, proyeksi habis
│  │  ├─ recurring.ts         # jadwal berulang, tanggal jatuh tempo
│  │  ├─ assets.ts            # nilai aset, alokasi, laba, proyeksi
│  │  ├─ insights.ts          # "catatan untukmu" (aturan, bukan ML)
│  │  ├─ merge.ts             # penggabungan dua Db (LWW + deterministik)
│  │  ├─ backupFile.ts        # format berkas cadangan + validasi + checksum
│  │  └─ scan.ts              # satu lintasan agregasi transaksi
│  ├─ data/                   # state & persistensi
│  │  ├─ db.ts                # baca/tulis localStorage, migrasi, karantina, kuota
│  │  ├─ store.tsx            # StoreProvider: semua aksi mutasi + snapshot
│  │  ├─ snapshots.ts         # snapshot lokal (maks 6, eviksi otomatis)
│  │  ├─ backup.ts            # ekspor/impor, enkripsi, CSV, simpan berkas
│  │  ├─ sync.ts              # klien hub (fetch + konfigurasi perangkat)
│  │  ├─ syncEngine.tsx       # tarik 8 dtk / dorong 1,2 dtk setelah perubahan
│  │  ├─ defaults.ts          # kategori bawaan & preset akun
│  │  ├─ institutions.ts      # daftar bank & e-wallet (nama, warna, monogram)
│  │  └─ seed.ts              # data contoh untuk mode demo
│  ├─ components/             # UI yang dipakai lintas halaman
│  │  ├─ ui.tsx               # Sheet, Tabs, Money, Icon, toast, Progress, dsb.
│  │  ├─ QuickAdd.tsx         # formulir catat transaksi (Ctrl+N)
│  │  ├─ SyncCard.tsx         # panel sinkronisasi di Pengaturan
│  │  ├─ HubLaunch.tsx        # tombol "Nyalakan hub" + dialog alamat/kode
│  │  ├─ Tour.tsx             # panduan 13 langkah
│  │  ├─ ErrorBoundary.tsx    # layar pemulihan saat React crash
│  │  └─ reactbits/           # komponen visual (ASCIIText, FallingText, GradientASCII)
│  └─ views/                  # satu berkas per rute
│     ├─ Welcome.tsx · Onboarding.tsx (4 langkah)
│     ├─ Dashboard.tsx · Transaksi.tsx · Akun.tsx · Rencana.tsx
│     ├─ Aset.tsx · Laporan.tsx · Berita.tsx · Pengaturan.tsx
│     └─ Design.tsx           # galeri internal (rute #/design)
├─ server/
│  ├─ hub.mjs                 # server LAN: pairing, state, perangkat, berita
│  ├─ news.mjs                # 12 sumber RSS + cache
│  ├─ store.mjs               # baca/tulis JSON, data dir (TRUEFINACE_DATA)
│  └─ data/                   # (gitignored) db.json, devices.json, pair.json, rev.json
├─ tests/                     # 8 berkas uji, 68 kasus, runner sendiri
├─ tools/                     # 28 skrip verifikasi & utilitas (lihat 05)
├─ docs/                      # dokumen teknis + memory ini
└─ src-tauri/
   ├─ Cargo.toml              # lib + bin, crate-type mobile
   ├─ src/lib.rs              # perintah app_info, hub_status, hub_start
   ├─ src/main.rs             # memanggil truefinace_lib::run()
   ├─ tauri.conf.json         # jendela, CSP, bundel
   ├─ tauri.windows.conf.json # resource hub khusus Windows
   ├─ icons/                  # ikon hasil `tauri icon` + sumber 1024 px
   └─ gen/android/            # proyek Gradle (di-commit, kecuali keystore)
```

## Berkas yang paling sering perlu disentuh

| Kebutuhan | Berkas |
| --- | --- |
| Menambah field data | `src/domain/types.ts` + migrasi di `src/data/db.ts` |
| Menambah aksi bisnis | `src/data/store.tsx` (dan uji di `tests/`) |
| Mengubah tampilan satu halaman | `src/views/<Halaman>.tsx` |
| Mengubah warna/ukuran global | `src/styles.css` (token di `:root` dan `[data-theme='dark']`) |
| Mengubah aturan sinkronisasi | `src/domain/merge.ts` + `server/hub.mjs` |
| Mengubah format cadangan | `src/domain/backupFile.ts` (+ `tests/backup.test.ts`) |
| Menambah perintah natif | `src-tauri/src/lib.rs` + `src/lib/hub.ts` |
| Menyentuh build Android | `src-tauri/gen/android/app/build.gradle.kts` |

## Alur data (ringkas)

1. **UI → aksi.** Komponen memanggil `useApp().actions.*` (mis. `addTx`).
2. **Aksi → state.** `mutate()` menghitung `Db` berikutnya dari `prev` (immutable),
   memperbarui `dbRef`, lalu `setDb`.
3. **State → disk.** `saveDb(db)` menulis satu kunci `localStorage`. Bila kuota
   penuh: `dropOldest()` menghapus snapshot tertua, lalu **satu** percobaan ulang.
   Hasilnya masuk `storage: { savedAt, error, bytes }` yang ditampilkan di Pengaturan
   dan banner di atas halaman.
4. **Snapshot.** Snapshot diambil saat aplikasi pertama dibuka (harian), sebelum
   pemulihan/impor/reset, dan saat data dari hub diterapkan.
5. **Sinkronisasi.** `useSyncEngine` menarik `/api/state` tiap 8 detik saat tab
   terlihat, menggabungkan dengan `mergeDb`, dan mendorong balik 1,2 detik setelah
   `fingerprint(db)` berubah. Status tersedia lewat `useSyncStatus()`.
6. **Berita.** `Berita.tsx` mencoba hub (`/api/news`) lebih dulu; kalau hub tidak
   ada, hanya Antara yang diambil langsung (CORS).

Detail tiap langkah ada di [04-alur.md](04-alur.md).
