# Uji Kegunaan Mandiri

Diukur pada build produksi (`vite build` → `dist/`), dijalankan di Chrome 159 headless lewat CDP (`tools/e2e.mjs`), viewport 1440×1000 dan 390×844 (emulasi mobile aktif).

## Hasil uji otomatis terakhir

| Pemeriksaan | Hasil |
|---|---|
| Overflow horizontal di 390 px | **0 px** (`scrollWidth − innerWidth`) |
| Quick Add dibuka dari topbar | ✅ sheet muncul, fokus di nominal |
| Simpan Rp 25.000 | ✅ saldo Beranda berubah `Rp 9.801.500` → `Rp 9.776.500` |
| Toast + undo | ✅ "Keluar · Rp 25.000 · Makan tersimpan / Urungkan" |
| Error console (error/warning/exception) | **0** |
| Halaman dipotret | 9 (6 desktop, 1 mobile, 1 Quick Add, 1 tema terang) |

## Tugas dan jumlah aksi (dihitung dari implementasi)

| # | Tugas | Target | Aksi | Status |
|---|---|---|---|---|
| 1 | Pengguna baru mencatat jajan Rp 25.000 | < 60 dtk | onboarding 1 klik → + → nominal → kategori → Simpan | ✅ alur, waktu belum diukur manusia |
| 2 | Catat pengeluaran kedua | ≤ 10 dtk, ≤ 4 aksi | `Ctrl+N` → `25000` → chip kategori → Enter | ✅ 4 aksi |
| 3 | Catat uang saku mendadak | ≤ 15 dtk | + → tab Masuk → nominal → kategori → Simpan | ✅ |
| 4 | Transfer BCA → DANA + fee | ≤ 20 dtk | + → Transfer → nominal → tujuan → fee → Simpan | ✅ |
| 5 | Buat budget Makan | ≤ 30 dtk | Rencana → Budget → "Set budget" (atau "Isi dari rata-rata 3 bulan") | ✅ |
| 6 | Cari "kopi" bulan lalu | ≤ 20 dtk | Transaksi → ketik → chip rentang "Semua waktu" | ✅ |
| 7 | Update nilai 4 aset | ≤ 60 dtk | Aset → "Update nilai" → 4 kolom → Simpan semua | ✅ |
| 8 | Backup lalu restore | ≤ 2 menit | Pengaturan → backup → passphrase; restore → file → passphrase → Periksa → Pulihkan | ✅ |

## Cacat yang ditemukan lewat build & screenshot, lalu diperbaiki

1. **Tombol ghost berubah putih di tema gelap** (kontras rusak) → warna eksplisit untuk `[data-theme='dark']`.
2. **Grafik 7 hari nyaris tak terlihat di tema gelap** → opasitas bar dinaikkan, tinggi minimum dijaga.
3. **Label sidebar terpotong dua baris** ("Tambah / cepat", "Ctrl / N") → `white-space: nowrap` + ukuran kbd dikecilkan.
4. **Badge "tanpa budget" tampil merah** seolah lewat budget → badge netral saat kategori belum punya budget.
5. **Angka budget tampil mentah `1200000`** di input → diformat `1.200.000`.
6. **Subtotal harian "−RP"** tanpa spasi → `− Rp`.
7. **Pintasan tertulis `⌘N`** padahal target utama Windows → `Ctrl N`.
8. Klaim "mobile meluber" ternyata artefak: Chrome headless memaksa lebar minimum ~500 px. Setelah diukur lewat CDP pada 390 px, overflow 0 px.

## Yang masih belum bisa dinilai

- Kontras aktual terhadap WCAG AA (belum diukur dengan alat a11y; estimasi manual).
- Rasa mengetik di HP nyata (keyboard, haptic, ukuran jari).
- Pembaca layar (NVDA/TalkBack) — belum diuji.
- Kecepatan pada perangkat kelas menengah; angka performa di bawah ini dari Node di mesin pengembangan.

## Performa (50.000 transaksi, `npm run perf`, mesin idle)

| Operasi | Rata-rata | Maks |
|---|---|---|
| Saldo semua akun | 4,7 ms | 5,6 ms |
| Total saldo | 4,1 ms | 5,0 ms |
| Ringkasan bulan | 39,8 ms | 49,7 ms |
| Pengeluaran per kategori | 28,5 ms | 38,9 ms |
| Insight engine (9 aturan) | 44,1 ms | 49,1 ms |
| Filter + cari + grup harian | 9,7 ms | 11,1 ms |

Semua di bawah target 100 ms. Sebelum `domain/scan.ts` ada, insight engine 139 ms.

## Verifikasi browser terakhir (CDP, 2026-12-19)

- Overflow horizontal 390 px: **0 px**.
- Quick Add: saldo Beranda berubah `Rp 9.801.500` → `Rp 9.776.500` setelah menyimpan Rp 25.000.
- Mode privasi: angka menjadi `Rp ★.✳☆░.＊＊░` (karakter acak, lalu menetap).
- Error console: **0**. Tangkapan layar: 12 (onboarding 2, desktop 7, mobile 1, Quick Add 1, privasi 1).

## Cacat desain yang ditemukan setelah redesign dan sudah diperbaiki

1. Tema gelap tidak pernah benar-benar teruji: Chrome headless memakai auto-dark mode. Sekarang `data-theme` dipaksa sebelum memotret.
2. Lebar minimum Chrome headless (~500 px) sempat membuat layout terlihat terpotong di 390 px; pengukuran sebenarnya 0 px overflow.
3. Grid institusi mencampur bank dan e-wallet dalam satu daftar panjang → dipisah per jenis.
4. "Uang tunai" menampilkan monogram aneh ("UA") → tetap inisial, tapi kategori dompet lain sekarang jelas lewat label.