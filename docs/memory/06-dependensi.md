# 06 — Teknologi, dependensi, integrasi, API

## Stack

| Lapisan | Teknologi | Bukti |
| --- | --- | --- |
| UI | React 19.2 + TypeScript 5.9 | `package.json`, `src/**/*.tsx` |
| Build web | Vite 7.2 (`base: './'`, target `es2022`) | `vite.config.ts` |
| Gaya | **satu** `src/styles.css` dengan custom property (tanpa Tailwind) | ADR-002, `src/styles.css` |
| State | Context + `useSyncExternalStore` (tanpa Zustand/Redux) | `src/data/store.tsx`, ADR-003 |
| Shell natif | Tauri 2 (~2.13) | `src-tauri/Cargo.toml` |
| Hub | Node.js `http` murni (tanpa Express/Fastify) | `server/hub.mjs` |
| Tes | runner sendiri di `tests/assert.ts` (tanpa Jest/Vitest) | ADR-008 |

## Dependensi JavaScript

**Runtime** (`dependencies`):

| Paket | Versi | Dipakai untuk |
| --- | --- | --- |
| `react` | ^19.2.0 | UI |
| `react-dom` | ^19.2.0 | render |
| `@tauri-apps/api` | ^2.13.0 | `invoke('hub_start')` dari `src/lib/hub.ts` |

**Pengembangan** (`devDependencies`):

| Paket | Versi | Dipakai untuk |
| --- | --- | --- |
| `@tauri-apps/cli` | ^2.13.1 | `tauri dev/build/icon/android` |
| `@vitejs/plugin-react` | ^5.1.0 | Fast Refresh |
| `vite` | ^7.2.0 | dev server & bundling |
| `typescript` | ^5.9.0 | typecheck |
| `@types/node` | ^26.6.12 | tipe Node untuk skrip `tools/` dan `tests/` |
| `@types/react`, `@types/react-dom` | ^19.2.0 | tipe React |

Tidak ada: Tailwind, shadcn, Zustand, TanStack Query, axios, lodash, library tanggal,
library chart, library RSS, plugin Tauri tambahan.

## Dependensi Rust

`src-tauri/Cargo.toml`:

```toml
[lib]  name = "truefinace_lib"  crate-type = ["staticlib", "cdylib", "rlib"]
[dependencies] tauri = "2", serde = { features = ["derive"] }, serde_json = "1"
[build-dependencies] tauri-build = "2"
[profile.release] codegen-units = 1, lto = true, opt-level = "s", strip = true
```

`crate-type` mobile wajib: tanpa `staticlib`/`cdylib`, `tauri android build` gagal
dengan "no library targets found".

## Perintah natif yang diekspos ke web

`src-tauri/src/lib.rs` → `invoke_handler![app_info, hub_status, hub_start]`:

| Perintah | Masukan | Keluaran |
| --- | --- | --- |
| `app_info` | — | `{ name, version, native }` |
| `hub_status` | — | `HubStatus` (tanpa kode) |
| `hub_start` | — | `HubStatus` + `code`, `expires_at`, `note` bila berhasil |

`HubStatus = { running, port, url, lan, code, expires_at, note }`.
Pemanggilnya `src/lib/hub.ts`; hanya dipakai bila `isNative()` (ada
`__TAURI_INTERNALS__`).

## Integrasi eksternal

Satu-satunya jaringan keluar adalah **RSS berita** dan **hub di LAN**.

### 12 sumber RSS (`server/news.mjs`)

| id | Nama | Cakupan | Bahasa |
| --- | --- | --- | --- |
| `cnbc` | CNBC Indonesia | lokal | id |
| `kontan` | Kontan | lokal | id |
| `antara` | Antara | lokal | id |
| `katadata` | Katadata | lokal | id |
| `tempo` | Tempo | lokal | id |
| `antara-dunia` | Antara Dunia | internasional | id |
| `kontan-global` | Kontan Global | internasional | id |
| `bbc` | BBC Business | internasional | en |
| `guardian` | The Guardian | internasional | en |
| `cnbc-world` | CNBC World | internasional | en |
| `nyt` | NYT Business | internasional | en |
| `marketwatch` | MarketWatch | internasional | en |

`src/lib/rss.ts` mem-parsing RSS/Atom sendiri (`parseFeed`, `decodeEntities`,
`stripHtml`), membatasi `max` item dan membuang duplikat (`dedupeItems`).

### API hub

Tabel endpoint lengkap ada di [03-data-dan-domain.md](03-data-dan-domain.md#protokol-hub).
Ringkas: `/health`, `/api/pair/{start,claim,code}`, `/api/state` (GET/POST),
`/api/devices` (GET/DELETE), `/api/news`, dan penyajian statis `dist/`.

Parameter `/api/news`: `limit` (default 60), `sumber` (id sumber), `paksa=1`
(abaikan cache). Balasan menyertakan `tersedia[]` berisi id/nama/tag semua sumber.

### Server MCP (`tools/mcp-server.mjs`)

Berjalan via stdio, membaca `server/data/db.json` yang sama dengan hub (ADR-017).
Perkakas yang didaftarkan:

| Tool | Fungsi |
| --- | --- |
| `finance_summary` | ringkasan saldo/arus kas |
| `list_accounts` | daftar akun + saldo |
| `list_transactions` | transaksi terbaru | 
| `add_transaction` | menambah transaksi |
| `list_budgets` | budget & pemakaian |

Ia menulis ke berkas yang sama dengan hub dan memakai `withLock` dari
`server/store.mjs` yang sama, sehingga penulisan dari hub dan MCP berurutan (dikunci
direktori `.lock`), bukan saling timpa.

## Database

Tidak ada server database. "Database" aplikasi adalah:

- `localStorage` di perangkat (kunci `truefinace.db`) — sumber kebenaran aplikasi;
- `server/data/db.json` di komputer hub — salinan gabungan untuk sinkronisasi;
- berkas `.json` ekspor/cadangan milik pengguna.

`db/schema.sql` (160 baris) ada di repositori sebagai rencana untuk SQLite, tetapi
**tidak dirujuk kode mana pun** saat ini — bukan bagian dari jalur runtime.

## Environment variable

Lihat [05-pengembangan.md](05-pengembangan.md#environment-variable):
`PORT`, `TRUEFINACE_DATA`, `TF_BASE`, `HUB_CHECK_CWD`.

## Aset yang dibundel

| Aset | Lokasi | Catatan |
| --- | --- | --- |
| Font Instrument Sans + Instrument Serif | `public/fonts/*.woff2` | dimuat lokal, bukan Google Fonts (ADR-011/018) |
| Ikon aplikasi | `src-tauri/icons/` | dibuat dari master 1024 px (`tools/make-icon.mjs` + `tauri icon`) |
| Tangkapan layar dokumentasi | `docs/screenshots/` | 25 berkas |

## Hak akses/kredensial

- PIN: hash SHA-256 + salt, tidak pernah menyimpan PIN asli (ADR-006).
- Berkas cadangan terenkripsi: PBKDF2 310k + AES-GCM, passphrase dari pengguna.
- Hub: token perangkat acak 24 byte (base64url), disimpan di hub sebagai hash.
- Keystore Android: `keystore.properties` + `*.jks` **gitignored**; hilangnya berkas
  ini berarti tidak bisa menerbitkan pembaruan dengan kunci yang sama.
