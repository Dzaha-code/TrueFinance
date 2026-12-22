# Memory Proyek — TrueFinace

Dokumen ini dibuat agar **agen AI atau pengembang baru** bisa memahami proyek ini
tanpa konteks tambahan. Semua isi di sini diturunkan dari kode dan berkas yang ada
di repositori pada versi aplikasi **0.9.0** (status per 22 Desember 2026), bukan dari asumsi.

> **Aturan pakai:** kalau dokumen dan kode berbeda, **kode yang benar**. Perbarui
> dokumen ini setiap kali perilaku berubah. Jangan menulis fitur yang belum ada —
> setiap klaim di sini bisa dilacak ke berkas yang disebutkan.

## Urutan baca yang disarankan

| # | Berkas | Isi |
| --- | --- | --- |
| 1 | [01-ringkasan.md](01-ringkasan.md) | Tujuan, siapa penggunanya, MVP, fitur yang ada, batasan |
| 2 | [02-arsitektur.md](02-arsitektur.md) | Lapisan, struktur folder, berkas penting, alur data |
| 3 | [03-data-dan-domain.md](03-data-dan-domain.md) | Bentuk data, aturan uang, penyimpanan, snapshot, format backup, protokol hub |
| 4 | [04-alur.md](04-alur.md) | Alur nyata: buka aplikasi, catat transaksi, sinkron, pulihkan, berita |
| 5 | [05-pengembangan.md](05-pengembangan.md) | Prasyarat, perintah menjalankan, build desktop/Android, menguji |
| 6 | [06-dependensi.md](06-dependensi.md) | Teknologi, dependensi, integrasi, API, environment variable |
| 7 | [07-keputusan.md](07-keputusan.md) | Aturan bisnis, invarian, ringkasan ADR |
| 8 | [08-status.md](08-status.md) | Status pekerjaan, known issues, risiko, roadmap |
| 9 | [09-kontribusi.md](09-kontribusi.md) | Alur kontribusi, gate mutu, troubleshooting |

## Fakta cepat

| Hal | Nilai | Sumber |
| --- | --- | --- |
| Nama produk | TrueFinace (nama kerja awal: Dompas) | `README.md`, `src-tauri/tauri.conf.json` |
| Versi | 0.9.0 | `package.json`, `Cargo.toml`, `tauri.conf.json`, `app/tauri.properties` (`versionCode=9000`) |
| Stack | React 19 + TypeScript + Vite 7, dibungkus Tauri 2 | `package.json`, `src-tauri/Cargo.toml` |
| Target | Windows x64, Windows ARM64, Android arm64 | `src-tauri/tauri.conf.json`, `docs/ANDROID.md` |
| Bahasa UI | Bahasa Indonesia (lihat catatan di 01) | `src/views/*` |
| Mata uang | Rupiah, **integer** | `src/lib/money.ts` |
| Penyimpanan | `localStorage` (JSON terversi), belum SQLite | `src/data/db.ts` |
| Tes | 68 kasus, 0 gagal | `npm test` |
| Telemetri | Tidak ada | tidak ada kode analytics/jaringan keluar selain RSS & hub |

## Peta dokumentasi lain

Dokumen lama tetap berlaku dan lebih dalam pada topiknya. Jangan menduplikasi isinya;
rujuk saja. Indeks lengkap: [docs/README.md](../README.md).

- [ARCHITECTURE.md](../ARCHITECTURE.md) — arsitektur dan keputusan lapisan
- [DECISIONS.md](../DECISIONS.md) — 18 ADR ringan (ADR-001…ADR-018)
- [SYNC.md](../SYNC.md) — protokol sinkronisasi hub
- [BACKUP.md](../BACKUP.md) — cadangan, snapshot, pemulihan
- [NEWS.md](../NEWS.md) — sumber RSS dan mode hub
- [ANDROID.md](../ANDROID.md) — resep build Android & Windows
- [MCP.md](../MCP.md) — server MCP untuk agen
- [PRD.md](../PRD.md), [CONCEPT.md](../CONCEPT.md) — niat produk
- [ROADMAP.md](../ROADMAP.md), [BACKLOG.md](../BACKLOG.md) — rencana
- [DESIGN-STANDARDS.md](../DESIGN-STANDARDS.md) — token dan standar visual
- [BRANCHES.md](../BRANCHES.md) — model branch
- [MAINTENANCE.md](../MAINTENANCE.md) — perawatan rutin

Catatan pribadi pemilik ada di `notes/` dan **di-ignore git** (`.gitignore`), bukan
bagian dari dokumentasi proyek.
