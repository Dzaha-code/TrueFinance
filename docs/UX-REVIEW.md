# Uji Kegunaan & Audit UX

> Status per 22 Desember 2026 · build 0.9.0. Dokumen ini merangkum hasil verifikasi otomatis,
> cacat yang sudah diperbaiki, dan hal yang belum bisa dinilai.

Diukur pada build produksi (`vite build` → `dist/`), dijalankan di Chrome 159 headless lewat CDP
(`tools/e2e.mjs`), viewport 1440×1000 dan 390×844 (emulasi mobile aktif), serta skrip verifikasi
lain di `tools/`.

## Hasil verifikasi otomatis terkini

| Pemeriksaan | Alat | Hasil |
|---|---|---|
| Overflow horizontal di 390 px | `tools/e2e.mjs` | **0 px** (`scrollWidth − innerWidth`) |
| Quick Add dibuka dari topbar | `tools/e2e.mjs` | ✅ sheet muncul, fokus di nominal |
| Simpan Rp 25.000 | `tools/e2e.mjs` | ✅ saldo Beranda berubah `Rp 9.801.500` → `Rp 9.776.500` |
| Toast + undo | `tools/e2e.mjs` | ✅ "Keluar · Rp 25.000 · Makan tersimpan / Urungkan" |
| Mode privasi | `tools/e2e.mjs` | ✅ angka disamarkan karakter acak lalu menetap sebagai `*` |
| Error console (error/warning/exception) | `tools/e2e.mjs` | **0** |
| Audit "AI slop" (tipografi, kontras, kartu bersarang, heading) | `tools/slop-check.mjs` | **0 temuan** di beranda, laporan, berita, pengaturan — dua tema |
| Kontras warna WCAG AA | `tools/contrast.mjs` | 23 pasang lulus |
| Cadangan & pemulihan (snapshot, file ber-checksum) | `tools/backup-e2e.mjs` | 8/8 |
| Tombol back Android menutup sheet dulu | `tools/back-button-check.mjs` | 6/6 |
| Tata letak HP 390×844 & 880×700 | `tools/mobile-shell-check.mjs` | 7/7 |
| Tirai gelap, keyboard layar kunci, hub satu klik, jeda PIN | `tools/ui-fixes-check.mjs` | 11/11 |

## Tugas dan jumlah aksi (dihitung dari implementasi)

| # | Tugas | Target | Aksi | Status |
|---|---|---|---|---|
| 1 | Pengguna baru mencatat jajan Rp 25.000 | < 60 dtk | onboarding 1 klik → + → nominal → kategori → Simpan | ✅ alur; waktu manusia belum diukur |
| 2 | Catat pengeluaran kedua | ≤ 10 dtk, ≤ 4 aksi | `Ctrl+N` → `25000` → chip kategori → Enter | ✅ 4 aksi |
| 3 | Catat uang saku mendadak | ≤ 15 dtk | + → tab Masuk → nominal → kategori → Simpan | ✅ |
| 4 | Transfer BCA → DANA + fee | ≤ 20 dtk | + → Transfer → nominal → tujuan → fee → Simpan | ✅ |
| 5 | Buat budget Makan | ≤ 30 dtk | Rencana → Budget → "Set budget" (atau "Isi dari rata-rata 3 bulan") | ✅ |
| 6 | Cari "kopi" bulan lalu | ≤ 20 dtk | Transaksi → ketik → chip rentang "Semua waktu" | ✅ |
| 7 | Update nilai 4 aset | ≤ 60 dtk | Aset → "Update nilai" → 4 kolom → Simpan semua | ✅ |
| 8 | Backup lalu restore | ≤ 2 menit | Pengaturan → backup → passphrase; restore → file → passphrase → Periksa → Pulihkan | ✅ |

## Cacat yang ditemukan lewat build & screenshot, lalu diperbaiki

1. **Tombol ghost berubah putih di tema gelap** (kontras rusak) → warna eksplisit untuk
   `[data-theme='dark']`.
2. **Grafik 7 hari nyaris tak terlihat di tema gelap** → opasitas bar dinaikkan, tinggi minimum dijaga.
3. **Label sidebar terpotong dua baris** ("Tambah / cepat", "Ctrl / N") → `white-space: nowrap` +
   ukuran `kbd` dikecilkan.
4. **Badge "tanpa budget" tampil merah** seolah lewat budget → badge netral saat kategori belum
   punya budget.
5. **Angka budget tampil mentah `1200000`** di input → diformat `1.200.000`.
6. **Subtotal harian "−RP"** tanpa spasi → `− Rp`.
7. **Pintasan tertulis `⌘N`** padahal target utama Windows → `Ctrl N`.
8. Klaim "mobile meluber" ternyata artefak: Chrome headless memaksa lebar minimum ±500 px. Setelah
   diukur lewat CDP pada 390 px, overflow 0 px.

## Cacat desain yang ditemukan setelah redesign dan sudah diperbaiki

1. Tema gelap tidak pernah benar-benar teruji: Chrome headless memakai auto-dark mode. Sekarang
   `data-theme` dipaksa sebelum memotret.
2. Lebar minimum Chrome headless (±500 px) sempat membuat layout terlihat terpotong di 390 px;
   pengukuran sebenarnya 0 px overflow.
3. Grid institusi mencampur bank dan e-wallet dalam satu daftar panjang → dipisah per jenis.
4. "Uang tunai" menampilkan monogram aneh ("UA") → tetap inisial, kategori dompet lain kini jelas
   lewat label.

## Yang masih belum bisa dinilai

- Waktu nyata yang dibutuhkan manusia (angka di atas dihitung dari jumlah aksi, bukan stopwatch).
- Rasa mengetik di HP nyata (keyboard, haptic, ukuran jari).
- Pembaca layar (NVDA/TalkBack) — belum diuji dengan alat nyata.
- Kecepatan pada perangkat kelas menengah; angka performa di bawah berasal dari Node di mesin
  pengembangan.
- Uji pada perangkat Android fisik dan lewat installer Windows.

## Performa (50.000 transaksi, `npm run perf`, mesin idle)

| Operasi | Rata-rata | Maks |
|---|---|---|
| Saldo semua akun | 4,7 ms | 5,6 ms |
| Total saldo | 4,1 ms | 5,0 ms |
| Ringkasan bulan | 39,8 ms | 49,7 ms |
| Pengeluaran per kategori | 28,5 ms | 38,9 ms |
| Insight engine (9 aturan) | 44,1 ms | 49,1 ms |
| Filter + cari + grup harian | 9,7 ms | 11,1 ms |

Semua di bawah target 100 ms. Sebelum `domain/scan.ts` ada, insight engine 139 ms (ADR-009).

## Riwayat verifikasi

- **19 Des 2026 — build awal 0.9.0:** e2e memotret 9 tangkapan layar (6 desktop, 1 mobile, 1 Quick
  Add, 1 tema terang), 0 error konsol, overflow 0 px di 390 px.
- **19 Des 2026 — verifikasi lanjutan:** 12 tangkapan layar (onboarding 2, desktop 7, mobile 1,
  Quick Add 1, privasi 1), 0 error konsol; audit slop 0 temuan di 5 halaman dua tema.
- **22 Des 2026 — dokumentasi:** 25 tangkapan layar pilihan diarsipkan di
  [`docs/screenshots/`](screenshots). Skrip `tools/` dijalankan manual; CI menjalankan typecheck,
  tes domain, smoke, dan build.
