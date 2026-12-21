# 07 — Aturan bisnis, keputusan teknis, invarian

## Aturan bisnis yang ditegakkan kode

| Aturan | Di mana | Catatan |
| --- | --- | --- |
| Semua nominal **integer rupiah** | `src/lib/money.ts`, `validateDb` | pecahan dianggap kesalahan keras saat impor |
| Transfer: saldo asal berkurang `amount + fee`, tujuan bertambah `amount` | `balances.ts` `deltaFor` | |
| Biaya admin transfer dihitung sebagai **pengeluaran** | `balances.ts` `monthTotals` | ADR-007 |
| Hapus transaksi = soft delete (`deletedAt`), bisa diurungkan | `store.tsx`, `App.tsx` (`Ctrl+Z`) | supaya ikut tersinkron |
| Budget: `pct ≥ 100` → `lewat`, `pct ≥ 80` → `hampir`, sisanya `aman` | `budgets.ts` | `rollover` menambah sisa bulan lalu |
| Target dianggap tercapai bila total kontribusi ≥ `targetAmount` | `store.tsx` (`achievedAt`) | kontribusi boleh negatif |
| Kunci aplikasi hanya aktif bila `lockEnabled && pinHash` | `store.tsx`, `App.tsx` | 6 digit, jeda 30 dtk setelah 5 salah |
| Pulihkan cadangan mempertahankan setelan perangkat | `Pengaturan.tsx` `keepDeviceSettings` | tema, privasi, PIN, bahasa tidak ikut berkas |
| Pemulihan selalu mengambil snapshot dulu | `store.tsx` `replaceDb` | alasan `sebelum-pulihkan` |
| Snapshot tidak menyimpan isi yang sama dua kali | `snapshots.ts` `fingerprint` | termasuk saat `force` |
| Sinkronisasi: stempel waktu terbaru menang; seri → JSON lebih besar | `merge.ts` | hasil harus komutatif |
| Tema, mode privasi, PIN **tidak** disinkronkan | `merge.ts` `SHARED_SETTINGS` | hanya `lang`, `targetSavingsRate`, `emergencyMonths`, `evaluationPeriod` |
| Kode pasangkan hanya dari localhost | `hub.mjs` `isLocal` | mencegah pembajakan dari Wi‑Fi yang sama |
| Kode pasangkan berlaku 10 menit | `PAIR_TTL_MS` | |
| `rev` naik hanya bila isi server bertambah | `hub.mjs` `sameContent` | mencegah loop sinkron |
| Mode privasi menyamarkan angka dengan `*` | `ui.tsx` `Scramble` | ADR-012, diubah dari `★` ke `*` |
| Tanpa telemetri / analytics | tidak ada kode terkait | klaim di UI `Pengaturan.tsx` |

## Invarian yang tidak boleh dilanggar

1. **Tidak ada nominal pecahan** di `Db`; validator impor menolak, `parseAmount`
   menolak ketikan pecahan.
2. **`db.settings.pinHash` tidak pernah berisi PIN asli.**
3. **`saveDb` tidak melempar.** Semua kegagalan dikembalikan sebagai `SaveResult`.
4. **Kegagalan baca tidak menghapus data.** Isi rusak dipindahkan ke
   `truefinace.db.rusak` sebelum database kosong dipakai.
5. **Snapshot tertua yang dibuang**, bukan yang terbaru, saat kuota penuh.
6. **`mergeDb(a,b)` dan `mergeDb(b,a)` menghasilkan isi yang setara** (diuji).
7. **Lapisan `domain/` tetap murni** — tanpa DOM, tanpa storage, tanpa `fetch`.
8. **Satu kunci `localStorage` = satu tulisan atomik** untuk database.
9. **Rahasia tidak masuk repo**: `*.jks`, `keystore.properties`, `server/data/`,
   `notes/`, `.toolchain/`, `.chrome*/` ada di `.gitignore`.
10. **Backup yang checksum-nya tidak cocok ditolak**, tidak dipulihkan sebagian.

## Ringkasan ADR (sumber lengkap: `docs/DECISIONS.md`)

| ADR | Judul | Status di kode |
| --- | --- | --- |
| 001 | Lapisan web dulu, shell Tauri menyusul | terwujud |
| 002 | CSS dengan design token, tanpa Tailwind/shadcn | terwujud (`src/styles.css`) |
| 003 | Tanpa Zustand dan TanStack Query | terwujud (`store.tsx`) |
| 004 | Waktu ISO lokal, bukan UTC | terwujud (`date.ts`) |
| 005 | JSON terversi sebagai langkah antara | terwujud (`db.ts`) |
| 006 | PIN SHA-256+salt, backup PBKDF2+AES-GCM | terwujud (`crypto.ts`) |
| 007 | Biaya admin transfer = pengeluaran | terwujud (`balances.ts`) |
| 008 | Runner tes bawaan Node | terwujud (`tests/assert.ts`) |
| 009 | Satu lintasan agregasi | terwujud (`domain/scan.ts`) |
| 010 | Shell Tauri 2 ditambahkan, SQLite ditunda | terwujud |
| 011 | Font dimuat lokal | digantikan ADR-018 (nama font), prinsip lokal tetap |
| 012 | Mode privasi scramble karakter | terwujud; karakter akhir sekarang `*` |
| 013 | Monogram bank/e-wallet, bukan logo resmi | terwujud (`institutions.ts`) |
| 014 | React Bits dipakai apa adanya, kecuali FallingText | terwujud (`components/reactbits`) |
| 015 | Token DESIGN.md lewat alias | terwujud |
| 016 | Sinkronisasi lewat hub lokal, bukan cloud | terwujud (`server/hub.mjs`) |
| 017 | Server MCP berbagi berkas dengan hub | terwujud (`tools/mcp-server.mjs`) |
| 018 | Font UI Instrument Sans | terwujud (`public/fonts`) |

## Keputusan yang diambil setelah 0.9.0 (belum punya ADR terpisah)

Catatan: perubahan ini tercatat di `CHANGELOG.md`, bukan di `DECISIONS.md`.

- **Hub dibundel sebagai resource Windows** + data hub di folder data aplikasi,
  bukan di folder program.
- **Path verbatim Tauri dibuang** sebelum diberikan ke Node (`plain_path` di `lib.rs`).
- **`Sheet` mendorong entri riwayat** agar tombol back Android menutup dialog dulu.
- **Inset sistem HP** (`--safe-top`/`--safe-bottom`) ditambahkan di akhir
  `styles.css` karena aturan padding breakpoint kecil menimpa `padding-top`.
- **Tirai dialog memakai `--scrim`** terpisah dari `--ink` (di tema gelap `--ink`
  hampir putih, sehingga tirai lama tampak putih).
