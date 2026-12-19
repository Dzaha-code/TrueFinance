# PRD — TrueFinace

> Ringkasan produk dari dokumen konsep pemilik (lihat `docs/CONCEPT.md`). Dokumen ini yang dipakai saat mengambil keputusan harian.

## 1. Masalah

Pemula punya pemasukan kecil tapi sering (uang saku, gaji part-time, pemberian orang tua) dan pengeluaran yang cepat lupa dicatat. Aplikasi keuangan yang ada biasanya: (a) butuh banyak langkah untuk satu transaksi, (b) menyimpan data di server orang lain, (c) berat untuk kebutuhan yang sederhana. Hasilnya aplikasi ditinggalkan dalam dua minggu.

## 2. Persona

| Persona | Kondisi | Yang paling dia butuhkan |
|---|---|---|
| **Pelajar / pemula** (utama) | Uang saku bulanan, pengeluaran kecil tapi sering, tidak pernah mencatat | Mencatat < 10 detik, tahu sisa uang, tidak dihakimi |
| **Pekerja muda** | Gaji bulanan, langganan, cicilan, mulai menabung | Budget, transaksi berulang, target, aset sederhana |
| **Pasangan / keluarga** (nanti) | Pemasukan gabungan, dompet bersama | Mode berbagi (v2, di luar lingkup sekarang) |

## 3. Tujuan

1. Transaksi pertama bisa dicatat < 60 detik sejak aplikasi dibuka, tanpa panduan.
2. Pencatatan harian < 10 detik, ≤ 4 aksi untuk kasus umum.
3. Tidak ada angka uang yang salah: saldo, budget, total, dan return dihitung dari transaksi.
4. Data tidak pernah meninggalkan perangkat; tidak ada kredensial bank.
5. Aplikasi terasa tenang dan rapi, bukan "proyek mahasiswa".

## 4. Non-tujuan (sekarang)

- Sinkronisasi cloud, akun pengguna, atau login.
- Menyimpan/mengelola kredensial bank, OTP, atau integrasi API bank.
- Nasihat investasi yang menjanjikan keuntungan.
- Multi-mata uang, OCR struk, import mutasi bank (v1.x).
- Fitur sosial, gamifikasi, atau laporan bergaya korporat.

## 5. Metrik keberhasilan

| Metrik | Target |
|---|---|
| Waktu mencatat (kasus umum) | ≤ 10 detik, ≤ 4 aksi |
| Transaksi pertama saat onboarding | < 60 detik |
| Kesalahan saldo pada tes properti | 0 |
| Ukuran installer desktop | < 15 MB |
| RAM idle | < 150 MB |
| Waktu buka aplikasi | < 1 detik (desktop) |
| Transaksi terkelola tanpa lag | 50.000 |

## 6. Lingkup MVP (v0.1–v0.3)

Akun/dompet, pemasukan (rutin & mendadak), pengeluaran (cash/cashless), transfer + biaya admin, Quick Add, dashboard, riwayat dengan filter/pencarian/undo, kunci aplikasi, backup & ekspor.

## 7. Lingkup v1.0

Budget per kategori (+ template 50/30/20), transaksi berulang (auto/konfirmasi), target tabungan, dana darurat otomatis, aset + evaluasi berkala, utang/piutang, kekayaan bersih, laporan bulanan/tahunan, insight engine berbasis aturan.

## 8. Aturan produk yang tidak boleh dilanggar

1. Tidak menyimpan password/PIN/OTP bank.
2. Uang integer rupiah; format hanya di lapisan tampilan.
3. Penulisan multi-tabel atomik.
4. Tanpa telemetri/jaringan keluar.
5. Setiap aksi destruktif bisa di-undo atau dikonfirmasi.
6. Bahasa Indonesia sederhana, tanpa jargon, tanpa menghakimi.
7. Insight selalu menyebut alasan dan bahwa itu pedoman umum.

## 9. Risiko utama

| Risiko | Mitigasi |
|---|---|
| Malas input → ditinggalkan | Quick Add, transaksi berulang, saran kategori dari riwayat |
| Data hilang | Backup terenkripsi + pengingat, salinan otomatis sebelum restore |
| Salah hitung | Integer + tes properti + satu sumber kebenaran |
| Scope membengkak | Roadmap berfase; hanya fase 1 yang wajib |
