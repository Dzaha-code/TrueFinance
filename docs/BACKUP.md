# Cadangan & pemulihan

Satu prinsip: **kehilangan data harus selalu bisa dibatalkan.** Ada tiga lapis
pertahanan, dan masing-masing bisa dipakai tanpa lapis lainnya.

| Lapis | Isi | Di mana | Kapan dibuat |
|---|---|---|---|
| 1. Penyimpanan utama | database aplikasi | `localStorage['truefinace.db']` | setiap perubahan |
| 2. Snapshot lokal | 6 salinan terakhir | `localStorage['truefinace.snapshots.v1']` | harian, dan sebelum pemulihan / impor / reset / sinkronisasi |
| 3. File ekspor | JSON ber-checksum atau terenkripsi | folder Unduhan / Drive pengguna | saat pengguna menekan ekspor |

Lapis 2 ada supaya pengguna tidak perlu ingat membuat file. Lapis 3 ada supaya data
selamat kalau perangkatnya hilang.

## Format file

```json
{
  "format": "truefinace-db",
  "version": 2,
  "exportedAt": "2026-12-19T08:12:44.918Z",
  "schemaVersion": 2,
  "counts": { "accounts": 5, "txs": 220, "...": 0 },
  "checksum": "9f2c…",
  "db": { "accounts": [], "txs": [] }
}
```

- `checksum` = SHA-256 dari JSON kanonik (kunci diurutkan), jadi perbedaan urutan
  properti tidak mengubah nilai.
- Kalau isi file berubah satu byte saja, pemulihan **ditolak** sebelum menyentuh
  penyimpanan: "Isi file berubah setelah dibuat".
- File lama `{ "kind": "truefinace.db", "db": … }` dari versi 0.7/0.8 tetap dibaca,
  ditandai `format lama · tanpa checksum` di layar konfirmasi.

Enkripsi (opsional) membungkus file di atas dengan AES-GCM; kunci diturunkan dari
passphrase lewat PBKDF2-SHA256. Lupa passphrase = file tidak bisa dibuka, dan itu
disampaikan sebelum tombol ditekan.

## Yang diperiksa sebelum data dipulihkan

`src/domain/backupFile.ts` menolak file yang:

- bukan JSON, atau bukan backup TrueFinace;
- dibuat oleh versi format yang lebih baru;
- punya id ganda dalam satu koleksi;
- berisi nominal bukan bilangan bulat (atau negatif);
- punya transfer tanpa akun tujuan, atau ke akun yang sama;
- punya transaksi tanpa tanggal valid;
- versi skemanya di luar jangkauan.

Yang **diperingatkan** tetapi tetap dipulihkan:

- transaksi menunjuk akun/kategori yang tidak ada di file;
- koleksi opsional tidak ada di file (diisi kosong).

Peringatan ditampilkan di layar konfirmasi sebelum tombol "Pulihkan sekarang".

## Aturan pemulihan

1. Snapshot dibuat lebih dulu — kalau isinya sama persis dengan snapshot terakhir,
   tidak ada duplikat yang disimpan.
2. Pengaturan milik perangkat **tidak** ikut diganti: PIN, tema, mode privasi, bahasa.
   Jadi memulihkan backup dari HP lain tidak mengunci kamu dengan PIN orang lain.
3. Penulisan dilakukan sekali; kalau penyimpanan menolak (kuota penuh), data lama
   tetap utuh dan layar menampilkan pesan galat — bukan diam-diam gagal.
4. Setelah berhasil, layar menutup dan snapshot sebelum pemulihan tetap ada di
   "Pulihan cepat", sehingga pemulihan itu sendiri bisa dibatalkan.

## Batas yang perlu diketahui

- Maksimal **6 snapshot**, total ±1,5 MB, satu snapshot maksimal 650 KB. Kalau
  penyimpanan penuh, snapshot **paling lama** yang dibuang lebih dulu.
- Aplikasi tidak bisa memastikan file ekspor benar-benar tersimpan: peramban tidak
  memberi tanda terima unduhan. Karena itu pesannya "file dibuat — cek folder
  Unduhan", bukan "tersimpan". Tombol **Salin JSON** dipakai kalau unduhan diblokir.
- Snapshot ada di perangkat yang sama dengan database. Kalau perangkat hilang,
  hanya lapis 3 yang menolong.

## Data yang tidak terbaca

Kalau isi `truefinace.db` rusak saat dibuka, isinya **tidak dihapus**: dipindahkan ke
`truefinace.db.rusak`, lalu Pengaturan menampilkan tawaran "Unduh data karantina".
Aplikasi lalu mulai dengan database kosong, dan snapshot terakhir masih bisa dipulihkan.

## Kalau aplikasi error total

`src/components/ErrorBoundary.tsx` menampilkan tiga jalan keluar tanpa perlu membuka
menu: muat ulang, **pulihkan snapshot terakhir**, dan unduh/salin detail error.

## Menguji sendiri

```bash
npm test                                        # 68 tes, termasuk format & snapshot
node --experimental-strip-types tools/backup-e2e.mjs
```

`tools/backup-e2e.mjs` menjalankan browser sungguhan: memastikan snapshot harian dibuat,
pemulihan snapshot berjalan, file ber-checksum bisa dipilih lewat input file, diperiksa,
lalu benar-benar masuk ke penyimpanan (8 pemeriksaan).
