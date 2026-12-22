# Ringkasan Konsep

> Status: referensi. Ringkasan dari dokumen konsep pemilik (`TrueFinace — Konsep Aplikasi Keuangan
> Pribadi` dan `AGENTS.md`) yang disimpan di luar repo ini. Untuk kebutuhan produk yang dipakai
> sehari-hari, lihat [PRD.md](PRD.md).

Ringkasan yang mengikat pekerjaan:

## Visi
Membantu pemula mengelola uang dengan kebiasaan yang bertahan bertahun-tahun, bukan aplikasi yang ditinggalkan dalam dua minggu.

## Tujuh prinsip desain
1. Catat < 10 detik.
2. Local-first (data di perangkat; tanpa akun, tanpa server, tanpa internet).
3. Privasi & keamanan dulu (tanpa kredensial bank; data bisa dikunci & dienkripsi).
4. Akun sebagai pusat (saldo dihitung dari transaksi, bukan diketik).
5. Ringan (installer < 15 MB, RAM idle < 150 MB, start < 1 detik).
6. Tahan lama (SQLite + ekspor CSV/JSON, skema bermigrasi, uang integer).
7. Mengajari, bukan menghakimi (insight menjelaskan alasan).

## Lingkup
- **MVP (v0.1–v0.3):** akun, pemasukan, pengeluaran, transfer, Quick Add, dashboard, riwayat, kunci aplikasi, backup & ekspor.
- **v1.0:** budget, transaksi berulang, target tabungan, dana darurat, aset + valuasi, utang/piutang, kekayaan bersih, laporan, insight.
- **v1.x–v2:** sinkronisasi E2EE, import mutasi, auto-kategori, OCR struk, multi-mata uang, simulasi, widget, pajak/zakat, asisten AI opsional.

## Batasan keras
1. Tidak menyimpan password/PIN/OTP/kredensial bank.
2. Uang = integer rupiah, tanpa float.
3. Penulisan multi-tabel dalam satu transaksi database.
4. Tanpa telemetri/jaringan keluar secara default.
5. Tauri capabilities least-privilege + CSP ketat.
6. Tidak ada aksi destruktif tanpa undo/konfirmasi.
7. Migrasi maju + backup otomatis sebelum migrasi.
8. Jangan commit rahasia.
9. Teks UI Bahasa Indonesia (English lewat i18n).
10. Tidak menjanjikan keuntungan; insight menyebut pedoman umum.

## Tech stack target
Tauri 2 · Rust (crypto/DB/scheduler) · React 19 + TypeScript + Vite · Tailwind + shadcn/ui (diganti CSS token, lihat ADR-002) · SQLite via `tauri-plugin-sql` (+ SQLCipher) · Drizzle (diganti repository sederhana, lihat ADR-005) · Zod · i18next · Vitest + Playwright + `cargo test` · GitHub Actions + `tauri-action`.

## Nama
Produk final: **TrueFinace**. "Dompas" (dompet + kompas) hanya nama kerja di dokumen konsep.
