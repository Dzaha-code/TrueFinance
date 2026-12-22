# Kebijakan Keamanan

TrueFinace menyimpan data keuangan pribadi di perangkat pengguna. Kami menghargai laporan
kerentanan yang bertanggung jawab dan akan menanggapinya sebaik mungkin.

## Versi yang didukung

| Versi | Didukung |
|---|---|
| 0.9.x | ✅ |
| < 0.9.0 | ❌ |

## Melaporkan kerentanan

**Jangan buka issue publik untuk kerentanan keamanan.** Gunakan fitur
[GitHub Security Advisories](https://github.com/Dzaha-code/TrueFinance/security/advisories/new)
(*Security → Report a vulnerability*) agar laporan bisa dibahas secara privat.

Sertakan bila memungkinkan:

- versi aplikasi dan platform (Windows x64/ARM64, Android, atau browser);
- langkah reproduksi yang paling singkat;
- dampak yang kamu perkirakan;
- saran perbaikan bila ada.

Kami berusaha memberi tanggapan awal dalam **7 hari kerja** dan akan memberi tahu bila perbaikan
sudah dirilis. Mohon beri waktu sebelum mempublikasikan detail secara terbuka.

**Jangan pernah mengirimkan** data keuangan asli, berkas cadangan pribadi, token hub, berkas
keystore, atau sandi dalam laporan.

## Model keamanan

TrueFinace adalah aplikasi *local-first* tanpa server pusat dan tanpa telemetri.

| Aspek | Implementasi |
|---|---|
| Penyimpanan | `localStorage` perangkat (JSON terversi), belum SQLite |
| Kunci aplikasi (PIN) | hash SHA-256 + salt per pemasangan; jeda 30 detik setelah 5 percobaan salah |
| Backup terenkripsi | PBKDF2-SHA256 310.000 iterasi → AES-256-GCM |
| Integritas berkas cadangan | SHA-256 atas JSON kanonik; perubahan satu byte → pemulihan ditolak |
| Kredensial bank | tidak pernah disimpan — hanya nama akun, jenis, dan 4 digit terakhir |
| Hub LAN | token perangkat acak 24 byte (disimpan sebagai hash SHA-256), kode pasangkan 6 angka sekali pakai (10 menit, maks. 6 percobaan/5 menit/IP), `pair/start` hanya dari loopback |
| Server MCP | stdio lokal, hanya berkas `server/data/db.json`; tanpa akses jaringan |
| Rahasia di repo | `*.jks`, `*.keystore`, `keystore.properties`, `.env*`, `server/data/` di-ignore Git |
| Shell Tauri | CSP ketat, capabilities minimum (`core:default`), satu perintah `app_info` + kontrol hub |

## Batasan yang diketahui

Batasan berikut adalah keputusan desain yang terdokumentasi, bukan kerentanan yang belum diperbaiki:

- **Hub memakai HTTP biasa di LAN**, tanpa TLS dan tanpa enkripsi ujung-ke-ujung. Pakai hanya di
  jaringan yang dipercaya. Sinkronisasi lintas jaringan dengan enkripsi masih berstatus rencana
  ([docs/CLOUD-SYNC.md](docs/CLOUD-SYNC.md)).
- **PIN adalah lapisan kunci tampilan**, bukan enkripsi database. PIN 4–6 digit lemah terhadap
  brute force lokal. Untuk melindungi data saat perangkat hilang, gunakan backup terenkripsi.
- **`localStorage` dapat dibersihkan sistem** pada Android saat penyimpanan menipis. Migrasi ke
  penyimpanan app-data/SQLite masih dalam rencana ([docs/ROADMAP.md](docs/ROADMAP.md)).
- **Penghapusan permanen budget, target, dan utang belum punya tombstone** sehingga dapat muncul
  kembali dari perangkat lain setelah sinkronisasi.
- **Keystore rilis Android disimpan di luar repo** (di-ignore Git). Pemilik wajib mencadangkannya;
  kehilangannya berarti aplikasi terpasang tidak bisa diperbarui dengan kunci yang sama.
- **APK dan installer belum diuji di perangkat fisik** pada rilis 0.9.0.

## Praktik aman untuk kontributor

- Jalankan `git status --porcelain` sebelum commit — pastikan tidak ada `keystore.properties`,
  `*.jks`, `server/data/`, `notes/`, atau `.env` yang ikut.
- Jangan melonggarkan CSP atau capabilities Tauri tanpa mencatat alasannya di
  [docs/DECISIONS.md](docs/DECISIONS.md).
- Setiap perubahan pada enkripsi, hashing PIN, atau protokol hub wajib disertai tes di `tests/`
  atau `tools/sync-test.mjs`.
