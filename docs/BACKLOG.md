# Backlog

> **Catatan (20 Des 2026):** beberapa status ⛔ di bawah sudah tidak benar — T-02
> (shell Tauri 2) dan packaging Android sudah selesai, begitu juga build desktop.
> Status terkini: [memory/08-status.md](memory/08-status.md).

Status: `✅ selesai` · `🟡 sebagian` · `⛔ belum`

## Epik A — Mencatat (inti)

| ID | Cerita | Prioritas | Status |
|---|---|---|---|
| US-01 | Membuat akun (dompet) dengan saldo awal | P0 | ✅ |
| US-02 | Mencatat pengeluaran < 10 detik | P0 | ✅ |
| US-03 | Mencatat pemasukan rutin & mendadak | P0 | ✅ |
| US-04 | Transfer antar akun tanpa mengacaukan laporan | P0 | ✅ |
| US-05 | Melihat saldo total & ringkasan bulan ini | P0 | ✅ |
| US-06 | Mencari & memfilter riwayat | P0 | ✅ |
| US-07 | Mengurungkan kesalahan dengan cepat | P0 | ✅ (undo 7 detik + `Ctrl+Z`) |
| US-08 | Mengunci app dengan PIN | P0 | ✅ (biometrik ⛔ butuh perangkat) |

## Epik B — Merencanakan

| ID | Cerita | Prioritas | Status |
|---|---|---|---|
| US-09 | Mengatur budget per kategori | P1 | ✅ (+ template & saran) |
| US-10 | Transaksi berulang otomatis/konfirmasi | P1 | ✅ (+ susul terlewat) |
| US-11 | Target tabungan dengan progres | P1 | ✅ |
| US-12 | Mencatat aset & evaluasi periodik | P1 | ✅ |
| US-13 | Mencatat utang/piutang | P1 | ✅ |
| US-14 | Kekayaan bersih dari waktu ke waktu | P1 | ✅ (deret per bulan) |
| US-15 | Insight yang menjelaskan alasannya | P1 | ✅ (9 aturan) |
| US-16 | Backup & restore aman | P1 | ✅ (AES-GCM) |
| US-17 | Ekspor CSV/JSON | P1 | ✅ |

## Epik C — Cerdas & jangka panjang

| ID | Cerita | Prioritas | Status |
|---|---|---|---|
| US-18 | Auto-kategori dari kebiasaan | P2 | ⛔ |
| US-19 | Import mutasi bank | P2 | ⛔ |
| US-20 | Sinkronisasi E2EE | P2 | ⛔ |
| US-21 | Multi-mata uang + kurs | P2 | ⛔ |
| US-22 | Skenario "bagaimana kalau" | P2 | ⛔ |
| US-23 | Widget desktop/HP | P2 | ⛔ |
| US-24 | OCR struk | P3 | ⛔ |
| US-25 | Pajak & zakat (opsional) | P3 | ⛔ |

## Teknis

| ID | Tugas | Prioritas | Status |
|---|---|---|---|
| T-01 | Adapter SQLite (`tauri-plugin-sql`) + migrasi | P0 | ⛔ |
| T-02 | Shell Tauri 2 (`src-tauri/`, capabilities, CSP) | P0 | ⛔ |
| T-03 | Seed 50.000 transaksi + audit performa daftar | P1 | ⛔ |
| T-04 | Tes komponen (jsdom) & E2E Playwright | P1 | ⛔ |
| T-05 | i18n EN lengkap | P2 | ⛔ |
| T-06 | CI GitHub Actions (typecheck, test, build) | P1 | ⛔ |
| T-07 | Auto-kategori berbasis aturan teks | P2 | ⛔ |
| T-08 | Notifikasi pengingat (Tauri plugin) | P2 | ⛔ |
