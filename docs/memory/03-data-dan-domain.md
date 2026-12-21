# 03 — Data, penyimpanan, dan protokol

Semua yang ada di sini diverifikasi dari `src/domain/types.ts`, `src/data/db.ts`,
`src/data/snapshots.ts`, `src/domain/backupFile.ts`, `server/hub.mjs`,
`server/store.mjs`.

## Model data (`Db`)

Satu objek JSON, `schemaVersion` saat ini **2**.

```ts
interface Db {
  schemaVersion: number;
  accounts: Account[];
  categories: Category[];
  txs: Tx[];
  budgets: Budget[];
  recurring: RecurringRule[];
  goals: Goal[];
  contributions: GoalContribution[];
  assets: Asset[];
  assetTxs: AssetTx[];
  valuations: Valuation[];
  debts: Debt[];
  debtPayments: DebtPayment[];
  settings: Settings;
  meta: { createdAt: string; updatedAt: string; demo: boolean };
}
```

Poin penting per tipe (lihat `src/domain/types.ts` untuk field lengkap):

| Tipe | Aturan yang ditegakkan kode |
| --- | --- |
| `Tx` | `amount` integer rupiah > 0; `fee` ≥ 0 (khusus transfer); `type` ∈ income/expense/transfer; transfer wajib `toAccountId`; hapus = `deletedAt` |
| `Account` | `openingBalance` integer; `institution` merujuk `src/data/institutions.ts`; arsip = `archivedAt` |
| `Category` | `kind` income/expense; `bucket` need/want/saving |
| `Budget` | per kategori per periode `YYYY-MM`; `rollover` opsional |
| `RecurringRule` | `frequency` daily/weekly/monthly/yearly, `interval`, `mode` auto/confirm, `nextDueDate` |
| `Goal` / `GoalContribution` | kontribusi boleh negatif (penarikan) |
| `Asset` / `AssetTx` / `Valuation` | kelas aset 8 macam; `assetTxs.kind` buy/sell/dividend/fee; valuasi per tanggal |
| `Debt` / `DebtPayment` | `direction` owe/owed; status open/paid |
| `Settings` | `lang`, `theme`, `privacyMode`, `lockEnabled`, `pinHash`, `pinSalt`, target & bulan darurat, `lastBackupAt`, `onboarded`, `tourDone` |

### Migrasi

`src/data/db.ts` memakai `MIGRATIONS` yang selalu maju (forward-only):

- **v1 → v2**: menambah `fee` pada setiap transaksi (default 0) dan mengisi
  `settings` dengan `DEFAULT_SETTINGS`.

Database dengan versi lebih baru dari aplikasi tidak "dipaksa turun"; berkas backup
di atas `SCHEMA_MAX` (99) ditolak dengan pesan "perbarui aplikasi".

## Aturan uang

`src/lib/money.ts`:

- `MAX_AMOUNT = 1_000_000_000_000_000` (Rp 1.000 triliun) — batas aman integer JS.
- `formatRp` memakai `Intl.NumberFormat('id-ID')` tanpa desimal, awalan `Rp `.
- `parseAmount` menerima ketikan seperti `10.000`, `rp 10.000`, `-10.000`; menolak
  pecahan dan nilai di atas `MAX_AMOUNT`.
- `formatTyping` memformat saat mengetik (pemisah ribuan) tanpa mengubah nilai.
- Tidak ada pembulatan implisit: nilai bukan integer adalah bug, dan validator backup
  menolaknya sebagai kesalahan keras.

## Kunci penyimpanan di perangkat

| Kunci `localStorage` | Isi | Ditulis oleh |
| --- | --- | --- |
| `truefinace.db` | seluruh `Db` (JSON) | `src/data/db.ts` |
| `truefinace.db.rusak` | data mentah yang gagal dibaca (karantina) | `src/data/db.ts` |
| `truefinace.snapshots.v1` | array snapshot lokal | `src/data/snapshots.ts` |
| `truefinace.sync` | `{ url, token, deviceId, deviceName, lastRev, lastSyncAt }` | `src/data/sync.ts` |
| `truefinace.hub` | alamat hub terakhir yang berhasil dipakai (Berita) | `src/views/Berita.tsx` |

Penulisan `truefinace.db` bersifat **satu kunci = satu tulisan**. `saveDb()`
mengembalikan `SaveResult`, tidak melempar error: pemanggil wajib tahu bila data
belum tersimpan. Bila kuota penuh (`QuotaExceededError` / `NS_ERROR_DOM_QUOTA_REACHED`
/ kode 22), store menghapus snapshot tertua lalu mencoba **sekali** lagi; kalau masih
gagal, pesan muncul di `storage.error` (banner + Pengaturan).

## Snapshot lokal

`src/data/snapshots.ts`:

| Konstanta | Nilai | Arti |
| --- | --- | --- |
| `MAX_SNAPSHOTS` | 6 | jumlah maksimum |
| `MAX_TOTAL_BYTES` | 1.500.000 | batas total penyimpanan snapshot |
| `MAX_ONE_BYTES` | 650.000 | satu snapshot yang lebih besar tidak disimpan |
| `DAILY_MS` | 24 jam | jeda snapshot harian |
| `SYNC_COOLDOWN_MS` | 10 menit | jeda snapshot karena sinkronisasi |

Alasan snapshot: `harian`, `sebelum-pulihkan`, `sebelum-impor`, `sebelum-reset`,
`sinkronisasi`. Snapshot menyimpan `fingerprint` (FNV-1a 32-bit) supaya isi yang sama
tidak disimpan berulang. Saat kuota penuh, **yang tertua** dibuang, bukan yang terbaru.

Snapshot harian diambil di dalam inisialisasi `useState` (bukan `useEffect`), karena
effect berjalan setelah paint pertama sehingga daftar snapshot masih kosong.

## Format berkas cadangan

`src/domain/backupFile.ts`:

```json
{
  "format": "truefinace-db",
  "version": 2,
  "exportedAt": "2026-12-19T…",
  "schemaVersion": 2,
  "counts": { "accounts": 5, "txs": 220, … },
  "checksum": "<sha256 hex dari canonicalJson(db)>",
  "db": { … }
}
```

- **Canonical JSON**: kunci diurutkan rekursif, sehingga checksum tidak berubah hanya
  karena urutan properti.
- `checksumOf` memakai WebCrypto `SHA-256`; bila tidak tersedia, checksum kosong dan
  statusnya `missing` (bukan `ok`).
- Berkas lama (0.7/0.8) tetap dibaca: `kind === 'truefinace.db'` atau objek dengan
  array `txs` dianggap format legacy (`legacy: true`).
- Berkas terenkripsi (`format: 'truefinace-backup'` + `data`) tidak dibuka di sini;
  `backup.ts` yang meminta passphrase lalu memanggil `fromEncrypted`.

### Validasi: keras vs peringatan

**Kesalahan keras → batal dipulihkan:**

- bukan objek database, tidak punya `accounts`/`txs`
- `schemaVersion` tidak valid atau > `SCHEMA_MAX`
- entri tanpa `id` atau `id` ganda dalam satu koleksi
- akun tanpa nama/jenis
- jenis transaksi tak dikenal, `amount`/`fee` bukan integer ≥ 0, tanggal tak valid
- transfer tanpa akun tujuan, atau tujuan = asal

**Peringatan → tetap dipulihkan, ditampilkan ke pengguna:**

- koleksi yang tidak ada di berkas (diisi `[]`)
- transaksi menunjuk akun/kategori yang tidak ada di berkas (dihitung jumlahnya)

### Enkripsi cadangan

`src/lib/crypto.ts`:

- PIN: `hashPin(pin, salt)` = Base64(SHA-256(`${salt}:${pin}`)).
- Berkas: `deriveKey` PBKDF2-SHA256 **310.000** iterasi → AES-GCM.
- Envelope terenkripsi: `{ format: 'truefinace-backup', …, data }`.
- Kunci/token tidak pernah disimpan di disk; hanya hash (PIN) dan token perangkat hub.

## Protokol hub

`server/hub.mjs`, port `PORT` (default **5277**), mendengarkan `0.0.0.0`, CORS terbuka,
batas badan **32 MB**.

| Endpoint | Metode | Butuh token | Keterangan |
| --- | --- | --- | --- |
| `/health` | GET | tidak | `{ ok, app, version, devices, rev }` |
| `/api/pair/start` | POST | tidak, **hanya localhost** | membuat kode 6 angka; dari IP non-lokal → 401 |
| `/api/pair/claim` | POST | tidak | tukar `{ code, deviceName }` → `{ deviceId, token, rev }` |
| `/api/pair/code` | POST | ya | buat kode untuk perangkat baru |
| `/api/state` | GET | ya | `{ rev, db }` |
| `/api/state` | POST | ya | kirim `{ db }`; server menggabung lalu balas `{ rev, changed, db }` |
| `/api/devices` | GET | ya | daftar perangkat |
| `/api/devices/:id` | DELETE | ya | lupakan perangkat |
| `/api/news` | GET | tidak | RSS agregat; parameter `limit`, `sumber`, `paksa=1` |
| `/*` | GET | tidak | menyajikan `dist/` (jatuh ke `index.html` bila rute tak ada) |

Aturan penting:

- **Kode pasangkan** berlaku 10 menit (`PAIR_TTL_MS`), disimpan di `pair.json`.
- **Token perangkat** dikirim sebagai `Authorization: Bearer …`; yang disimpan di
  `devices.json` hanya **hash SHA-256**-nya.
- `pair/start` hanya boleh dari `127.0.0.1`/`::1` — mencegah orang di Wi‑Fi yang sama
  membuat kode tanpa izin. Aplikasi desktop memakai aturan ini.
- **`rev`** naik hanya bila isi di server benar-benar bertambah
  (`!sameContent(current, merged)`).
- Penggabungan memakai `mergeDb` dari `src/domain/merge.ts` — lihat di bawah.
- Berita tidak butuh token supaya HP bisa membaca tanpa pasangan.

### Berkas data hub

| Berkas | Isi |
| --- | --- |
| `db.json` | database gabungan |
| `devices.json` | `{ devices: [{ id, name, tokenHash, createdAt, lastSeenAt }] }` |
| `pair.json` | `{ code, expiresAt }` sementara |
| `rev.json` | `{ rev }` |
| `hub.log` | hanya saat dijalankan aplikasi desktop (stdout/stderr hub) |

Lokasi: `server/data/` saat dev, atau `%APPDATA%\id.truefinace.app\hub` saat aplikasi
terpasang (diatur perintah Rust lewat `TRUEFINACE_DATA`). Penulisan memakai berkas
sementara + `rename` (atomik) dan `withLock` berbasis direktori `.lock`.

## Aturan penggabungan (`mergeDb`)

ADR-016. Diuji di `tests/merge.test.ts`.

1. Setiap koleksi digabung **per `id`**, bukan per dokumen.
2. Bila `id` sama, pemenangnya stempel waktu terbaru
   (`updatedAt` → `createdAt` → `occurredAt` → `paidAt` → `contributedAt` → `valuedAt`).
3. Bila stempel sama, dipilih JSON yang lebih besar secara leksikografis — sehingga
   `gabung(a,b) == gabung(b,a)` (deterministik, tidak ada konflik "tergantung urutan").
4. Soft delete (`deletedAt`, `archivedAt`) ikut tersinkron, jadi penghapusan menyebar.
5. Yang dibagi hanya `lang`, `targetSavingsRate`, `emergencyMonths`, `evaluationPeriod`.
   Tema, mode privasi, dan PIN **tidak** disinkronkan.
6. `meta.demo` menjadi `true` hanya bila **kedua** sisi data contoh.

## Perhitungan domain (ringkas)

| Berkas | Fungsi kunci |
| --- | --- |
| `balances.ts` | `accountBalance`, `monthTotals`, `netWorth`, `essentialMonthly` |
| `budgets.ts` | `budgetStatus` (aman/hampir/lewat), `projectedRunOutDate`, `splitAmount` |
| `recurring.ts` | `dueDates`, `advanceRule`, `monthlyEquivalent` |
| `assets.ts` | `assetStat`, `allocation`, `simpleReturn`, `netWorthSeries` |
| `insights.ts` | `buildInsights` — aturan tetap (bukan model statistik) |
| `scan.ts` | satu lintasan agregasi untuk dashboard/laporan |

Tidak ada perhitungan uang di komponen; komponen hanya merender hasil domain.
