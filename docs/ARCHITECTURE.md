# Arsitektur TrueFinace

Dokumen ini menjelaskan bagaimana bagian-bagian aplikasi bekerja sama, apa yang dianggap
"benar" di dalam sistem, dan di mana batas antar lapisan. Keputusan yang punya alternatif
tertulis sebagai ADR di [DECISIONS.md](DECISIONS.md). Konteks lengkap untuk agen/pengembang baru
ada di [memory/02-arsitektur.md](memory/02-arsitektur.md).

## 1. Bentuk sistem

```
┌──────────────────────────── perangkat pengguna ────────────────────────────┐
│  React 19 + TypeScript (Vite)                                              │
│                                                                            │
│   views/ ──▶ store.tsx ──▶ domain/ (murni)                                 │
│      │           │                                                         │
│      │           ├──▶ data/db.ts ──▶ localStorage (JSON + schemaVersion)   │
│      │           └──▶ syncEngine ──▶ HTTP ─┐                               │
│      └── components/ (ui, QuickAdd, Tour)  │                               │
└────────────────────────────────────────────┼───────────────────────────────┘
                                             │ LAN (opsional)
                                 ┌───────────▼───────────┐
                                 │   server/hub.mjs      │
                                 │  /api/state /api/pair │
                                 │  /api/news  /health   │
                                 │  server/data/db.json  │
                                 └───────────┬───────────┘
                                             │ stdio
                                 ┌───────────▼───────────┐
                                 │ tools/mcp-server.mjs  │  ← opencode / Hermes
                                 └───────────────────────┘
```

Semua fitur inti bekerja **tanpa** hub. Hub hanya menambah dua hal: menyamakan data antar
perangkat, dan menyajikan berita (karena RSS tidak bisa diambil langsung dari browser
lintas-origin).

## 2. Lapisan dan aturan ketergantungan

| Lapisan | Boleh bergantung pada | Tidak boleh |
|---|---|---|
| `domain/` | `lib/`, tipe sendiri | React, DOM, localStorage, fetch |
| `data/` | `domain/`, `lib/`, localStorage/fetch | komponen UI |
| `components/`, `views/` | `data/`, `domain/` (hanya baca), `lib/` | menulis langsung ke localStorage |
| `server/` | `domain/merge.ts`, `data/db.ts` (tipe + emptyDb) | React |

`domain/` bebas dari React dan penyimpanan, sehingga bisa dites dengan Node polos
(`node --experimental-strip-types`) tanpa bundler — lihat ADR-008.

## 3. Invarian yang dijaga

1. **Uang adalah integer rupiah.** `parseAmount` menolak pecahan; tidak ada operasi float pada nominal.
2. **Saldo dihitung, bukan disimpan.** `totalBalance(accounts, txs)` = saldo awal + seluruh efek transaksi.
   Tidak ada kolom `balance` yang bisa melenceng.
3. **Transfer bukan pemasukan/pengeluaran.** Hanya `fee` yang dihitung sebagai pengeluaran (ADR-007).
4. **Semua penulisan multi-tabel atomik** di level store: satu `mutate()` menghasilkan satu state baru,
   lalu satu `saveDb()`.
5. **Penghapusan transaksi bersifat lunak** (`deletedAt`), sehingga undo dan sinkronisasi tetap konsisten.
6. **Tidak ada data sensitif bank**: hanya nama, jenis, 4 digit terakhir, email/username.

## 4. Alur data

```
aksi pengguna ──▶ actions.* ──▶ mutate(prev => next) ──▶ setDb ──▶ React render
                                                   └──▶ saveDb(localStorage)
                                                   └──▶ (bila tersambung) syncEngine mendorong
```

- `mutate` selalu menyalin state (tidak memutasi objek lama) dan menaikkan `meta.updatedAt`.
- `saveDb` menulis `schemaVersion`; `loadDb` menjalankan migrasi berurutan bila versi lama.
- `applyRemote` adalah satu-satunya jalur yang memasang state **tanpa** menaikkan `meta.updatedAt`,
  supaya hasil tarikan hub tidak memicu dorongan balik tanpa akhir.

## 5. Mesin sinkronisasi

`src/data/syncEngine.tsx` menjalankan siklus yang sama setiap kali dipicu (interval 8 detik,
fokus jendela, atau tombol manual):

1. `GET /api/state` → `{rev, db}`.
2. Bila `rev` berbeda dari yang terakhir dilihat: `mergeDb(lokal, remote)` → pasang bila isinya berubah.
3. Bila sidik jari isi lokal (`fingerprint`) berbeda dari yang terakhir dikirim: `POST /api/state`.
4. Hub menggabungkan, menaikkan `rev` hanya bila datanya benar-benar bertambah, dan membalas
   `changed` bila klien tertinggal.

Penggabungan (`src/domain/merge.ts`):

- per `id`, bukan per dokumen;
- `updatedAt` terbaru menang; bila sama, dipilih JSON yang lebih besar (deterministik);
- gabung(A,B) = gabung(B,A) dan gabung(A,A) = A — diuji di `tests/merge.test.ts`;
- preferensi tampilan tidak ikut; hanya `lang`, `targetSavingsRate`, `emergencyMonths`,
  `evaluationPeriod`.

## 6. Hub

`server/hub.mjs` sengaja tanpa dependensi:

- **Pemasangan**: kode 6 angka sekali pakai (10 menit), maksimal 6 percobaan/5 menit/IP.
  Kode pertama hanya bisa diminta dari loopback (komputer hub). Token 24 byte, disimpan sebagai hash.
- **Penyimpanan**: `server/data/db.json`, ditulis atomik (`write` + `rename`) dengan kunci direktori
  (`.lock`) agar tidak bertabrakan dengan server MCP.
- **Static**: menyajikan `dist/` supaya HP cukup membuka `http://<ip>:5277`.
- **Berita**: `GET /api/news` memanggil `server/news.mjs`, cache 5 menit di memori.

## 7. Server MCP

`tools/mcp-server.mjs` berbicara JSON-RPC 2.0 lewat stdio. Ia mengimpor logika domain yang sama
(`balances`, `scan`, `insights`, `money`, `date`), jadi angka yang dilihat agen identik dengan
aplikasi. Penulisan memakai kunci berkas yang sama dengan hub (ADR-017).

## 8. Shell Tauri

`src-tauri/` berisi jendela 1180×800, CSP ketat, capabilities `core:default` saja, dan perintah
`app_info`, `hub_status`, `hub_start`. Frontend dipanggil lewat protokol kustom; tidak ada skrip
eksternal.

Catatan packaging: `src-tauri/tauri.conf.json` memakai CSP
`connect-src 'self' ipc: http://ipc.localhost http: https:` agar aplikasi terpaket bisa memanggil
hub LAN (`http://<ip>:5277`) dan mengambil RSS berita. Bila ingin lebih ketat, batasi daftar itu ke
alamat hub tertentu.

## 9. Di mana menambah sesuatu

| Ingin menambah | Taruh di |
|---|---|
| Aturan uang baru | `src/domain/` + tes di `tests/` |
| Kolom/entitas baru | `src/domain/types.ts`, `data/db.ts` (migrasi), `db/schema.sql` |
| Layar baru | `src/views/`, daftarkan di `App.tsx` (`Route`, `TITLES`) |
| Endpoint hub | `server/hub.mjs`, klien di `src/data/` |
| Tool MCP | `tools/mcp-server.mjs` (`TOOLS` + `callTool`) |
| Sumber berita | `server/news.mjs` (`SOURCES`) |
