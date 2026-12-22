# Backlog

Status per **22 Desember 2026**, versi aplikasi **0.9.0**.

Legenda: `✅ selesai` · `🟡 sebagian` · `⛔ belum`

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
| US-08 | Mengunci app dengan PIN | P0 | 🟡 (PIN + jeda 5 percobaan ✅; biometrik ⛔ butuh perangkat) |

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
| US-16 | Backup & restore aman | P1 | ✅ (AES-GCM + checksum + snapshot lokal) |
| US-17 | Ekspor CSV/JSON | P1 | ✅ |

## Epik C — Cerdas & jangka panjang

| ID | Cerita | Prioritas | Status |
|---|---|---|---|
| US-18 | Auto-kategori dari kebiasaan | P2 | ⛔ |
| US-19 | Import mutasi bank (CSV) | P2 | ⛔ |
| US-20 | Sinkronisasi antarperangkat | P2 | 🟡 (hub LAN ✅; E2EE lintas jaringan ⛔ — lihat [CLOUD-SYNC.md](CLOUD-SYNC.md)) |
| US-21 | Multi-mata uang + kurs | P2 | ⛔ |
| US-22 | Skenario "bagaimana kalau" | P2 | ⛔ |
| US-23 | Widget desktop/HP | P2 | ⛔ |
| US-24 | OCR struk | P3 | ⛔ |
| US-25 | Pajak & zakat (opsional) | P3 | ⛔ |

## Tambahan yang sudah terkirim (0.8–0.9)

| ID | Fitur | Status |
|---|---|---|
| US-26 | Sinkronisasi hub LAN: pasangkan perangkat, tarik/dorong, gabung per `id` | ✅ ([SYNC.md](SYNC.md)) |
| US-27 | Halaman Berita: 12 sumber RSS, filter cakupan & bahasa, cache 5 menit | ✅ ([NEWS.md](NEWS.md)) |
| US-28 | Server MCP untuk agen AI (`finance_summary`, `list_*`, `add_transaction`) | ✅ ([MCP.md](MCP.md)) |
| US-29 | Cadangan ber-checksum, 6 snapshot lokal, karantina data rusak, `ErrorBoundary` | ✅ ([BACKUP.md](BACKUP.md)) |
| US-30 | Packaging Windows x64/ARM64 + Android APK/AAB bertanda tangan | ✅ ([ANDROID.md](ANDROID.md)) |

## Teknis

| ID | Tugas | Prioritas | Status |
|---|---|---|---|
| T-01 | Adapter SQLite (`tauri-plugin-sql`) + impor sekali jalan + SQLCipher | P0 | ⛔ |
| T-02 | Shell Tauri 2 (`src-tauri/`, capabilities, CSP, perintah hub) | P0 | ✅ |
| T-03 | Seed 50.000 transaksi + audit performa | P1 | 🟡 (benchmark domain `npm run perf` ✅; audit daftar UI 50.000 transaksi ⛔) |
| T-04 | Tes komponen (jsdom) & E2E Playwright | P1 | 🟡 (skrip verifikasi browser via CDP di `tools/` ✅; jsdom/Playwright ⛔) |
| T-05 | i18n EN lengkap | P2 | ⛔ |
| T-06 | CI GitHub Actions (typecheck, test, smoke, build) | P1 | ✅ (`.github/workflows/ci.yml`) |
| T-07 | Auto-kategori berbasis aturan teks | P2 | ⛔ |
| T-08 | Notifikasi pengingat (Tauri plugin) | P2 | ⛔ |
| T-09 | Auto-update + unggah artefak rilis dengan checksum | P2 | ⛔ |
| T-10 | Uji perangkat fisik Android & installer Windows | P1 | ⛔ |
| T-11 | Dependabot + template issue/PR | P3 | ✅ (`.github/`) |
