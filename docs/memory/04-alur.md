# 04 — Alur kerja aplikasi

Semua alur di bawah mengacu ke kode yang ada, bukan rancangan.

## 1. Buka aplikasi

```
main.tsx
  └─ <App>
       └─ ErrorBoundary → StoreProvider (baca truefinace.db, migrasi, snapshot harian)
            └─ Root: Privacy → Toast → QuickAdd → Tour → Shell
                 ├─ belum onboarded?  → <Onboarding>  (langkah 0 = Welcome)
                 ├─ terkunci?         → <LockScreen>
                 └─ selain itu        → Shell (rail/topnav + halaman sesuai hash)
```

- `StoreProvider` memakai **lazy `useState`** untuk membaca database; snapshot harian
  diambil di dalam inisialisasi itu (bukan efek) supaya daftar snapshot tidak kosong
  pada render pertama.
- Status terkunci dihitung sekali di awal: `lockEnabled && pinHash`.
- Rute memakai hash (`#/beranda`, `#/transaksi`, …). Pintasan angka `1`–`6` berpindah
  halaman, `7` membuka Pengaturan saat fokus tidak di kolom input.

## 2. Onboarding (4 langkah)

| Langkah | Isi | Aksi |
| --- | --- | --- |
| 0 | `Welcome` — "Mulai" atau "Coba dengan data contoh" | `loadDemo()` mengisi `seed.ts` |
| 1 | Akun pertama (nama, jenis, saldo awal, institusi) | `addAccount` |
| 2 | Pilih kategori bawaan | `addCategory` |
| 3 | PIN opsional | `updateSettings({ onboarded: true, lockEnabled, pinHash, pinSalt })` |

Setelah selesai, tour 13 langkah berjalan sekali (`settings.tourDone`).

## 3. Kunci dan buka

- `actions.lock()` hanya mengunci bila `lockEnabled` dan `pinHash` ada.
- `LockScreen`: 6 digit; menerima klik, **ketikan keyboard** (angka, Backspace, Enter)
  dan tempel (`Ctrl+V`). 5 percobaan salah → jeda 30 detik, disimpan di
  `sessionStorage` (`truefinace.lock.until`) supaya muat ulang tidak mereset.
- PIN tidak pernah dibandingkan sebagai teks: `hashPin(pin, salt)` lalu dibandingkan
  dengan `settings.pinHash`.

## 4. Mencatat transaksi

1. `Ctrl+N`, tombol "Catat", atau FAB membuka `QuickAdd` (Sheet).
2. Formulir mengisi: jenis (pemasukan/pengeluaran/transfer), nominal
   (`formatTyping`), akun, kategori, tanggal, catatan, metode.
3. `actions.addTx` membuat `Tx` dengan `id` baru, `createdAt`/`updatedAt` = sekarang.
4. `mutate()` menulis ke state → `saveDb` → `localStorage`. Jika gagal, banner
   penyimpanan muncul dan data **tetap di memori** (belum tersimpan).
5. Transaksi terakhir yang dihapus bisa dipulihkan dengan `Ctrl+Z`
   (`actions.restoreTx` pada `deletedAt` terbaru).
6. Sheet menutup diri saat tombol back Android ditekan: `Sheet` mendorong satu entri
   riwayat dan mendengarkan `popstate` (`src/components/ui.tsx`).

## 5. Rencana: budget, berulang, target, utang

- **Budget**: `setBudget(categoryId, period, amount, rollover)`. Status dihitung
  `budgetStatus()` → `aman` (<80%), `hampir` (≥80%), `lewat` (>100%). `rollover`
  memakai sisa bulan lalu (`rolloverAmount`).
- **Berulang**: aturan punya `nextDueDate`; `dueDates()` menghasilkan tanggal jatuh
  tempo, `advanceRule()` memajukan setelah dijalankan. Mode `auto` membuat transaksi
  langsung, `confirm` menunggu konfirmasi pengguna.
- **Target**: `contributeGoal(goalId, amount)` menambah `GoalContribution` (boleh
  negatif); progres = jumlah kontribusi / `targetAmount`.
- **Utang**: `payDebt` mencatat `DebtPayment`, `settleDebt` menutup, `reopenDebt`
  membuka lagi. Total utang/piutang dihitung `openDebtTotal()`.

## 6. Sinkronisasi

### 6a. Memasangkan perangkat

```
HP/PC baru                       Hub (komputer)
   │  POST /api/pair/claim {code, deviceName}
   │ ─────────────────────────────► cek pair.json (kode + belum kedaluwarsa)
   │ ◄───────────────────────────── { deviceId, token, rev }
   │  simpan ke localStorage 'truefinace.sync'
```

Kode dibuat dengan dua cara:

- **Dari komputer hub** (localhost saja): `POST /api/pair/start` — inilah yang
  dipakai tombol "Nyalakan hub" di aplikasi desktop (Rust `hub_start`).
- **Dari perangkat yang sudah terpasang**: `POST /api/pair/code` (butuh token).

### 6b. Sinkronisasi berjalan

`src/data/syncEngine.tsx`:

| Pemicu | Waktu |
| --- | --- |
| Interval tarik | 8 detik, hanya bila tab terlihat |
| Kembali fokus / tab aktif | langsung |
| Setelah perubahan lokal | 1,2 detik setelah `fingerprint(db)` berubah |
| Event manual | `window.dispatchEvent(new Event('truefinace:sync'))` (dipakai tombol hub) |

Urutan satu putaran:

1. `GET /api/state` → `{ rev, db }`.
2. Bila `rev` berbeda dari `lastRev`, `mergeDb(local, remote)`; kalau isinya berubah,
   `applyRemote` (yang juga mengambil snapshot `sinkronisasi`).
3. Bila `fingerprint(local)` berbeda dari yang terakhir didorong → `POST /api/state`.
4. Server menggabung lagi, menaikkan `rev` hanya bila isinya bertambah, lalu membalas
   `{ rev, changed, db }`. Bila `changed`, klien menggabung sekali lagi.
5. Status (`idle`/`syncing`/`ok`/`error`) dibagikan lewat `useSyncStatus()` dan
   ditampilkan `SyncCard`.

Konflik tidak "ditanyakan" ke pengguna: pemenangnya stempel waktu terbaru
(`mergeDb`, ADR-016). Penghapusan ikut menyebar karena soft delete.

## 7. Cadangan, pemulihan, dan pemulihan darurat

| Aksi | Lokasi UI | Yang terjadi |
| --- | --- | --- |
| Backup terenkripsi | Pengaturan → Data | `toEncrypted` (PBKDF2 310k + AES-GCM) → `saveFile` |
| Ekspor JSON | idem | `sealBackup` (checksum SHA-256) |
| Ekspor CSV | idem / Laporan | `toCsv` |
| Salin JSON | idem | `copyText` (fallback bila unduhan tidak didukung) |
| Pulihkan dari file | idem | `parseBackup`/`openBackup` → ringkasan (jumlah, format, checksum, peringatan) → konfirmasi → `replaceDb` |
| Snapshot lokal | idem | daftar 6 snapshot, tombol Pulihkan/Hapus |
| Karantina | idem | bila ada data rusak, tawarkan unduh isi mentah lalu bersihkan |

Aturan pemulihan:

1. **Snapshot diambil dulu** (`sebelum-pulihkan`), jadi pemulihan selalu bisa dibatalkan.
2. **Setelan perangkat dipertahankan** (`keepDeviceSettings`): tema, mode privasi, PIN,
   bahasa tidak ikut dari berkas — supaya memulihkan cadangan orang lain tidak
   mengunci pengguna dari perangkatnya sendiri.
3. `replaceDb` mengembalikan `false` bila penyimpanan menolak; UI menampilkan error
   dan **data lama tetap dipakai**.
4. `saveFile` memakai Web Share API bila tersedia (Android), lalu unduhan, lalu
   salin ke papan klip. Aplikasi tidak bisa memastikan berkas benar-benar tersimpan —
   karena itu pesannya "file dibuat — cek folder Unduhan".

## 8. Saat terjadi crash

`ErrorBoundary` (`src/components/ErrorBoundary.tsx`) menampilkan tiga jalan keluar:

- muat ulang,
- **pulihkan snapshot terakhir** (langsung dari penyimpanan, tanpa lewat Pengaturan),
- unduh/salin detail error.

Ini penting karena layar Pengaturan bisa jadi tidak bisa dicapai saat React crash.

## 9. Berita

```
Berita.tsx
  ├─ coba hub: GET {hub}/health (timeout 1,6 dtk) → GET /api/news?limit=400
  │    └─ bila berhasil: semua 12 sumber, filter cakupan & bahasa
  └─ bila hub tidak ada: fetch langsung hanya ke Antara (CORS)
       └─ sumber lain menampilkan keadaan kosong + tombol "Nyalakan hub"
```

Alamat hub terakhir disimpan di `truefinace.hub`. Filter: cakupan
(`lokal`/`internasional`/`semua`) dan bahasa (`id`/`en`/`semua`). Judul berita
memakai atribut `lang` sesuai bahasanya.

## 10. Menyalakan hub dari aplikasi desktop

```
tombol "Nyalakan hub" (HubLaunch)
  └─ invoke('hub_start')  [src/lib/hub.ts]
       └─ Rust: cari server/hub.mjs (resources → folder proyek)
            ├─ hub sudah hidup? → POST /api/pair/start
            └─ belum → spawn `node --experimental-strip-types server/hub.mjs`
                       (cwd = akar resource, TRUEFINACE_DATA = %APPDATA%\<id>\hub)
                       tunggu /health maksimal 15 detik
       └─ balas { running, url, lan, code, expires_at, note }
  └─ dialog menampilkan alamat LAN + kode 6 angka
       └─ tombol "Sambungkan komputer ini" → pairWithHub('http://localhost:5277', code, …)
```

Kegagalan tidak disembunyikan: `stdout`/`stderr` hub ditulis ke `hub.log`, dan 5 baris
terakhirnya ikut ditampilkan bila `/health` tidak menjawab dalam 15 detik.

Catatan teknis penting: path dari Tauri berawalan `\\?\` (verbatim) dan **tidak bisa**
dipakai Node sebagai argumen skrip (`path.resolve` menafsirkannya sebagai UNC →
`EISDIR: lstat 'C:'`). Karena itu Rust memakai `plain_path()` untuk membuang awalan
tersebut sebelum men-spawn.

## 11. Ketika penyimpanan penuh atau data rusak

- **Penuh**: `saveDb` → `quota` → buang snapshot tertua → coba sekali lagi → bila tetap
  gagal, `storage.error` diisi dan banner muncul di atas halaman. Data di memori tidak
  dibuang, sehingga pengguna masih bisa mengekspor.
- **Rusak**: `loadDb` memindahkan isi mentah ke `truefinace.db.rusak` lalu memulai
  dengan database kosong. Pengaturan menawarkan unduh isi karantina.
