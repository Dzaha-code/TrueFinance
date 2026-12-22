# Asumsi

Keputusan yang diambil ketika dokumen produk tidak mengaturnya. Bila salah, koreksi di sini lalu
ubah kodenya. Status per 22 Desember 2026 (versi 0.9.0).

1. **Nama produk** — dipakai `TrueFinace` (bukan Dompas) sesuai instruksi pemilik. Istilah "Dompas"
   hanya muncul di dokumen konsep sebagai nama kerja. Nama repositori GitHub adalah `TrueFinance`.
2. **Satu pengguna, satu perangkat** — tidak ada konsep keluarga/berbagi sampai v2. Semua data
   berada di satu dokumen database; hub hanya menggabungkan salinan antarperangkat milik pengguna
   yang sama.
3. **Zona waktu tunggal** — hari dan bulan mengikuti zona perangkat. Tidak ada konversi UTC.
4. **Mata uang tunggal IDR** — kolom `currency` disiapkan di tipe aset/akun tetapi belum dipakai
   untuk konversi.
5. **Transfer tidak menambah pemasukan/pengeluaran**, tetapi biaya admin dihitung pengeluaran (ADR-007).
6. **Akun tidak dihapus keras** — hanya diarsipkan agar laporan lama tetap benar. Penghapusan
   permanen hanya lewat "Hapus semua data".
7. **Kategori bawaan** — 14 kategori (10 pengeluaran, 4 pemasukan) dianggap cukup untuk pelajar dan
   pekerja muda.
8. **Budget bulanan** — periode `YYYY-MM`, dimulai tanggal 1. Belum ada opsi "bulan mulai tanggal 25" (gajian).
9. **Rollover** — sisa bulan lalu dibawa sebagai penambah budget bulan ini, hanya untuk kategori
   yang ditandai.
10. **Dana darurat** — dihitung dari rata-rata 3 bulan kategori bucket `need`, dikali jumlah bulan
    target (default 3).
11. **Inflasi** — asumsi 3% per tahun untuk perbandingan return; angka ini konstanta di insight,
    bukan data pasar.
12. **PIN 4–6 angka** — dianggap cukup sebagai lapisan app lock, bukan pengganti enkripsi database.
13. **Backup** — berkas `.json` berisi envelope ber-checksum atau terenkripsi; restore selalu
    membuat snapshot data lama lebih dulu.
14. **Demo** — data contoh deterministik (seed tetap) supaya tampilan stabil antar sesi; 3 bulan
    terakhir relatif terhadap hari ini.
15. **Bahasa** — UI Bahasa Indonesia; English disiapkan sebagai kunci i18n tetapi belum lengkap.
16. **Angka target** — 20% menabung dan 3 bulan dana darurat adalah default yang bisa diubah, bukan
    klaim normatif.
