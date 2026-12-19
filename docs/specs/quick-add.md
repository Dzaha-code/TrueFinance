# Fitur: Quick Add

## Tujuan pengguna
Sebagai pelajar yang baru pulang kuliah, saya ingin mencatat jajan Rp 25.000 dalam hitungan detik agar pencatatan tidak terasa seperti tugas.

## Alur
1. Tekan tombol **+** (desktop: `Ctrl/Cmd+N`) → sheet terbuka, fokus langsung di nominal.
2. Ketik nominal (`25000`, `25rb`, `1,5jt`, `2jt500`). Pratinjau "Tersimpan sebagai Rp …" muncul langsung.
3. Pilih tipe: Keluar (default) / Masuk / Transfer.
4. Pilih kategori lewat chip favorit (5 teratas dari riwayat) atau dropdown lengkap.
5. Akun terakhir dipakai sudah terpilih otomatis.
6. Catatan opsional disembunyikan di balik "Tambah catatan".
7. Simpan (Enter) atau "Simpan & tambah lagi" untuk input beruntun.
8. Toast: "Keluar · Rp 25.000 · Makan tersimpan [Urungkan]". Pengguna tetap di layar semula.

## Kriteria penerimaan
- [x] Given nominal `0` atau kosong, When Simpan, Then muncul pesan jelas dan fokus kembali ke nominal.
- [x] Given nominal `50rb`, When disimpan, Then tersimpan 50.000 (integer).
- [x] Given tipe transfer dengan akun asal = akun tujuan, When Simpan, Then ditolak dengan pesan, bukan error teknis.
- [x] Given transaksi tersimpan, When menekan Urungkan dalam 7 detik, Then transaksi dihapus (soft delete) dan saldo kembali.
- [x] Given pengguna menyimpan, Then halaman tidak berpindah.
- [x] Given `Ctrl/Cmd+N`, Then sheet terbuka; `Esc` menutup.

## Kasus tepi
- Nominal sangat besar (> Rp 1.000 triliun) ditolak dengan pesan "Nominal terlalu besar".
- `1.500.000`, `1 500 000`, `Rp 25.000` diterima.
- `abc`, `12x`, `1.2.3.4` ditolak.
- Akun yang diarsipkan tidak muncul di pilihan.
- Belum ada akun sama sekali → sheet menampilkan pesan bahwa akun harus dibuat dulu (saat ini: dropdown kosong + error "Pilih akun dulu").

## Keadaan layar
- **Kosong:** nominal placeholder `0`, hint format.
- **Memuat:** tidak ada (operasi lokal, < 1 ms).
- **Error:** teks di bawah field, bukan alert.
- **Sukses:** toast + angka berubah di belakang sheet.

## Microcopy (ID)
- Judul: "Tambah cepat"
- Hint nominal: "Bisa ketik 50rb, 1,5jt, atau 2jt500."
- Tombol: "Simpan", "Simpan & tambah lagi"
- Toast: "Keluar · Rp 25.000 · Makan tersimpan" + "Urungkan"

## Tes
- Unit: `tests/money.test.ts` (parser & format), `tests/balances.test.ts` (efek saldo).
- Integrasi/UI: belum ada (butuh jsdom/Playwright).
- E2E: rencana M8 — hitung jumlah aksi ≤ 4.

## Di luar lingkup
- OCR struk, lampiran foto, rekomendasi merchant otomatis (v1.x).
- Nominal dengan mata uang selain IDR.
