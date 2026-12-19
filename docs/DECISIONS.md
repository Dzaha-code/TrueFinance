# Keputusan Teknis (ADR ringan)

## ADR-001: Lapisan web dulu, shell Tauri menyusul
- Tanggal: 2026-12-19
- Konteks: target akhir Tauri 2, tetapi lingkungan pengembangan agen tidak bisa menjalankan toolchain native (sandbox memblokir spawn proses; kompilasi Rust butuh waktu lama dan tidak bisa diverifikasi visual).
- Opsi: (A) langsung Tauri, (B) React + Vite dulu lalu dibungkus Tauri, (C) vanilla JS.
- Keputusan: **B**.
- Alasan: seluruh logika produk (uang, budget, insight) bisa dites tanpa shell; UI bisa diverifikasi di browser biasa; pembungkusan Tauri tidak mengubah kode domain.
- Konsekuensi: `src-tauri/` belum ada; penyimpanan masih localStorage sampai adapter SQLite dibuat. Risiko: perlu satu kali penyesuaian saat pindah ke SQLite (sudah diantisipasi lewat `db/schema.sql` dan store terpusat).
- Status: Diterima

## ADR-002: CSS dengan design token, tanpa Tailwind/shadcn
- Tanggal: 2026-12-19
- Konteks: butuh tampilan konsisten, terang/gelap, responsif, dengan dependensi sesedikit mungkin.
- Opsi: (A) Tailwind + shadcn/ui, (B) CSS Modules, (C) satu stylesheet dengan custom properties.
- Keputusan: **C**.
- Alasan: nol dependensi tambahan, ukuran bundel kecil, token mudah dibaca dan diubah; komponen yang dibutuhkan sedikit dan spesifik (bukan katalog komponen besar).
- Konsekuensi: tidak ada util kelas instan; konsistensi dijaga manual lewat token. Mudah dimigrasikan ke Tailwind bila tim bertambah.
- Status: Diterima

## ADR-003: Tanpa Zustand dan TanStack Query
- Tanggal: 2026-12-19
- Konteks: satu pengguna, data lokal, tidak ada jaringan.
- Opsi: (A) Zustand + React Query, (B) React Context + reducer, (C) Redux Toolkit.
- Keputusan: **B**.
- Alasan: cache invalidasi tidak relevan tanpa server; satu store + aksi eksplisit lebih mudah ditelusuri.
- Konsekuensi: selector manual; performa cukup untuk ≤ 50.000 transaksi karena daftar difilter di memori. Bila tumbuh, pecah per fitur.
- Status: Diterima

## ADR-004: Waktu disimpan sebagai ISO lokal, bukan UTC
- Tanggal: 2026-12-19
- Konteks: konsep menyebut ISO-8601 UTC, tetapi batas hari (grup "Hari ini", budget bulanan) harus mengikuti hari pengguna.
- Keputusan: simpan `YYYY-MM-DDTHH:mm:ss` waktu lokal, tanpa konversi zona.
- Alasan: satu perangkat, satu zona; menghindari transaksi pukul 23:30 WIB jatuh ke hari berikutnya.
- Konsekuensi: bila nanti ada sinkronisasi multi-zona, perlu field tambahan `tz_offset` saat migrasi (sudah disiapkan sebagai migrasi maju).
- Status: Diterima

## ADR-005: Penyimpanan JSON terversi sebagai langkah antara
- Tanggal: 2026-12-19
- Konteks: skema target SQLite, tetapi shell Tauri belum ada; butuh sesuatu yang bisa dijalankan hari ini.
- Keputusan: satu dokumen JSON (`schemaVersion` + `MIGRATIONS`) di satu kunci localStorage, ditulis atomik (satu `setItem`).
- Alasan: menjaga bentuk data sama dengan `db/schema.sql` (array tabel), sehingga adapter SQLite tinggal mengganti fungsi `loadDb`/`saveDb`.
- Konsekuensi: batas kuota ±5 MB; tidak ada query SQL. Dokumen tetap bisa diekspor/dipulihkan.
- Status: Diterima (sementara)

## ADR-006: PIN dengan SHA-256 + salt, backup dengan PBKDF2 + AES-GCM
- Tanggal: 2026-12-19
- Konteks: konsep menyarankan Argon2id. Di WebView/browser hanya WebCrypto yang tersedia tanpa dependensi native.
- Keputusan: PIN → SHA-256(salt + pin), salt acak 12 byte per pemasangan. Backup → PBKDF2-SHA256 310.000 iterasi → AES-256-GCM.
- Alasan: keduanya tersedia di semua target (browser, WebView Tauri, Node untuk tes); tidak menambah dependensi.
- Konsekuensi: PIN 4–6 digit pada dasarnya lemah terhadap brute force lokal; karena itu app lock adalah lapisan tambahan, bukan pengganti enkripsi database. Saat SQLCipher aktif, kunci database tetap dari keychain OS.
- Status: Diterima

## ADR-007: Biaya admin transfer dihitung sebagai pengeluaran
- Tanggal: 2026-12-19
- Konteks: transfer bukan pemasukan/pengeluaran, tetapi biaya admin benar-benar mengurangi uang.
- Keputusan: nominal transfer tidak masuk laporan pemasukan/pengeluaran; biaya admin masuk pengeluaran bulan tersebut.
- Alasan: total kekayaan tetap konsisten (uang keluar = biaya), dan laporan tidak "menghilangkan" uang.
- Konsekuensi: total pengeluaran = pengeluaran + biaya transfer. Diuji di `tests/balances.test.ts`.
- Status: Diterima

## ADR-008: Runner tes bawaan Node
- Tanggal: 2026-12-19
- Konteks: Vitest membutuhkan esbuild yang di sandbox ini diblokir (`spawn EPERM`), sehingga tes tidak bisa dijalankan sama sekali.
- Keputusan: tes domain memakai `node --experimental-strip-types` + runner kecil (`tests/assert.ts`) dengan API mirip `describe/it/expect`.
- Alasan: nol dependensi, bisa dieksekusi di lingkungan ini, tetap kompatibel bila nanti pindah ke Vitest (nama API sama).
- Konsekuensi: tidak ada fitur watch/coverage bawaan; tes komponen (jsdom) belum ada.
- Status: Diterima

## ADR-009: Satu lintasan agregasi (domain/scan.ts)
- Tanggal: 2026-12-19
- Konteks: pada 50.000 transaksi, insight engine butuh 139 ms karena memindai daftar transaksi 5–6 kali (ringkasan bulan, kategori, kebutuhan, minggu ini, 90 hari).
- Opsi: (A) cache hasil di DB, (B) satu fungsi scan yang menghitung semua agregat sekaligus, (C) indeks di memori.
- Keputusan: **B**.
- Alasan: satu lintasan O(n) menghapus pengulangan tanpa menambah struktur data baru; hasilnya 52 ms, dan Beranda/Laporan memakai scan yang sama sehingga tidak ada angka yang dihitung dua cara.
- Konsekuensi: scanTransactions harus diperbarui bila ada agregat baru; monthTotals/spendByCategory tetap ada untuk pemakaian satu periode.
- Status: Diterima

## ADR-010: Shell Tauri 2 ditambahkan, SQLite tetap ditunda
- Tanggal: 2026-12-19
- Konteks: M7 membutuhkan shell native untuk enkripsi DB dan keychain. Shell bisa dibuat sekarang; adapter SQLite belum bisa diverifikasi tanpa build penuh.
- Keputusan: tambahkan `src-tauri/` (Tauri 2, CSP ketat, capabilities `core:default`, satu perintah `app_info`) dan ikon; penyimpanan tetap JSON selama SQLite belum diuji.
- Alasan: shell yang tidak dipakai untuk menyimpan data tetap aman ditambahkan, sedangkan memindahkan penyimpanan tanpa bisa menguji backup/restore berisiko kehilangan data.
- Konsekuensi: `npm run app:build` menghasilkan aplikasi desktop yang masih memakai localStorage; migrasi ke SQLite menjadi pekerjaan M7 lanjutan dengan satu kali impor data.
- Status: Diterima

## ADR-011: Font dimuat lokal, bukan dari Google Fonts
- Tanggal: 2026-12-19
- Konteks: butuh tipografi yang terasa premium, tetapi CSP ketat dan prinsip local-first melarang permintaan ke CDN saat aplikasi berjalan.
- Keputusan: unduh sekali (tools/fetch-fonts.mjs) lalu simpan di `public/fonts/`; CSS memakai `@font-face` lokal. Plus Jakarta Sans (UI) + Instrument Serif (display), keduanya OFL.
- Konsekuensi: menambah ~48 KB aset statis; tidak ada permintaan jaringan saat runtime; bila font perlu diganti, cukup ganti dua file.
- Status: Diterima

## ADR-012: Mode privasi memakai scramble karakter, bukan blur
- Tanggal: 2026-12-19
- Konteks: blur terasa pasif dan tetap memperlihatkan panjang angka; pemilik meminta efek bintang/pagar yang interaktif.
- Keputusan: komponen `Scramble` mengganti digit dengan karakter acak selama ~850 ms lalu menetap jadi `★`, dapat dipicu ulang saat disentuh; menghormati `prefers-reduced-motion` (langsung menetap).
- Konsekuensi: angka tidak lagi bisa "ditebak" dari blur; biaya render kecil (interval 55 ms hanya saat transisi).
- Status: Diterima

## ADR-013: Monogram bank/e-wallet, bukan logo resmi
- Tanggal: 2026-12-19
- Konteks: pemilih akun butuh ikon yang mudah dikenali untuk 18 bank + 8 e-wallet Indonesia.
- Keputusan: setiap institusi punya inisial (BCA, MDR, DANA) dengan warna merek pada kotak membulat, disimpan di `data/institutions.ts`.
- Alasan: logo resmi berhak cipta dan berisiko; monogram tetap cepat dikenali, tajam di semua ukuran, dan satu berkas data.
- Konsekuensi: bukan logo asli; bila pemilik punya izin aset resmi, penggantian hanya di satu berkas.
- Status: Diterima

## ADR-014: Komponen React Bits dipakai apa adanya, kecuali FallingText
- Tanggal: 2026-12-19
- Konteks: pemilik meminta `GradientASCII`, `ASCIIText`, dan `FallingText` dari React Bits untuk layar sambutan.
- Keputusan: `GradientASCII` dan `ASCIIText` diunduh dari repo resmi (`src/ts-default/...`) dan dipakai tanpa perubahan. `FallingText` ditulis sendiri dengan API serupa tanpa `matter-js`.
- Alasan: dua komponen pertama tidak punya dependensi (WebGL2 murni). `FallingText` resmi membutuhkan `matter-js` (~90 kB) hanya untuk satu baris tagline; versi lokal cukup 1 file, tetap jatuh–menumpuk–kembali, dan menghormati `prefers-reduced-motion`.
- Konsekuensi: perilaku draggable/scroll-trigger milik versi resmi tidak ada; bila nanti dibutuhkan, ganti dengan komponen resmi + `matter-js`.
- Status: Diterima

## ADR-015: Token DESIGN.md diterapkan lewat alias, bukan menulis ulang semua komponen
- Tanggal: 2026-12-19
- Konteks: DESIGN.md memperkenalkan penamaan token baru (canvas/panel/text/ink) sementara seluruh komponen sudah memakai nama lama (bg/line/muted).
- Keputusan: token resmi ditambahkan, lalu nama lama dipetakan sebagai alias (`--bg: var(--canvas)`, `--muted: var(--text-muted)`, dst.). Shell, kartu, tombol, dan Beranda ditulis ulang; komponen lain mengikuti otomatis.
- Alasan: perubahan kecil dan bisa ditinjau; tidak ada komponen yang perlu disentuh untuk sekadar ganti warna.
- Konsekuensi: sebagian CSS lama (`.side`, `.topbar`) menjadi mati dan perlu dibersihkan saat menyentuh file itu lagi.
- Status: Diterima

## ADR-016: Sinkronisasi lewat hub lokal, bukan akun cloud
- Tanggal: 2026-12-19
- Konteks: pemilik ingin data HP dan komputer sama, dengan "login + kode". Aplikasi ini local-first: tidak ada server, tidak ada akun, tidak ada telemetri (AGENTS.md). Sinkronisasi antarperangkat secara teknis butuh titik temu.
- Keputusan: titik temu berupa **hub** Node yang berjalan di komputer pemilik (`server/hub.mjs`), hanya di LAN. Perangkat baru memasukkan kode 6 angka sekali pakai (10 menit) lalu menerima token per perangkat (hub menyimpan hash SHA-256). Penggabungan data per `id` dengan `updatedAt` terbaru menang dan tie-break deterministik (`src/domain/merge.ts`). Preferensi tampilan dan PIN tidak disinkronkan.
- Alasan: (a) tidak butuh akun/email/OTP dari pihak ketiga, jadi janji "data tidak keluar rumah" tetap benar; (b) bisa dipakai hari ini tanpa menyewa server; (c) hub sekaligus menyajikan `dist/` sehingga HP cukup membuka alamat IP komputer.
- Konsekuensi: HP dan komputer harus satu jaringan; hub harus menyala; lalu lintas HTTP tanpa TLS di LAN; belum ada relay cloud maupun E2E encryption. Bila nanti butuh sinkron antarjaringan, langkah berikutnya adalah relay opsional dengan payload terenkripsi (kunci dari passphrase pengguna) — hub tetap tidak bisa membaca isi. Penghapusan permanen budget/target/utang belum punya tombstone sehingga bisa "hidup lagi" dari perangkat lain; dicatat di docs/SYNC.md.
- Status: Diterima (dapat ditinjau ulang bila pemilik ingin akun cloud)

## ADR-017: Server MCP berbagi berkas dengan hub, bukan API baru
- Tanggal: 2026-12-19
- Konteks: agen AI (opencode/Hermes) perlu membaca dan mencatat transaksi yang sama dengan aplikasi.
- Keputusan: `tools/mcp-server.mjs` berbicara MCP stdio dan memakai `server/data/db.json` yang sama dengan hub, lewat `server/store.mjs` (kunci berkas + rename atomik). Logika uang diimpor dari `src/domain/*` dengan `--experimental-strip-types`, bukan ditulis ulang.
- Alasan: satu sumber kebenaran; tidak ada duplikasi rumus saldo/budget; agen tidak perlu tahu protokol hub.
- Konsekuensi: butuh Node 22 dan berkas data bersama; bila hub menulis bersamaan, kunci berkas memperlambat tetapi tidak mengunci transaksi antardua penulis secara sempurna (risiko rendah untuk satu pengguna). Tool MCP sengaja dibatasi pada baca + catat transaksi; belum ada tool hapus/ubah.
- Status: Diterima

## ADR-018: Font UI diganti ke Instrument Sans (menggantikan pasangan di ADR-011)
- Tanggal: 2026-12-19
- Konteks: audit Impeccable menandai "overused font" karena Plus Jakarta Sans dipakai untuk 97-100% teks. Plus Jakarta Sans adalah salah satu huruf paling sering muncul di dashboard buatan generator, jadi produk ini terlihat seperti template meski layout-nya sudah khas.
- Keputusan: UI memakai **Instrument Sans** (400-700, variabel, OFL), berpasangan dengan **Instrument Serif** yang sudah dipakai untuk judul. Keduanya satu superfamili, jadi serif dan sans-nya memang dirancang berdampingan. Angka tetap sans (lewat `--num`) karena Instrument Sans punya tabular figures - diuji: lebar "1111" dan "8888" sama (96 px pada 40 px).
- Alasan: (a) menghapus sinyal "template" tanpa mengorbankan keterbacaan; (b) metrik hampir sama dengan font lama (teks 13 px: 212 px vs 213 px), jadi layout tidak bergeser; (c) tetap satu keluarga huruf, ukuran unduh mirip (29 KB vs 27 KB).
- Konsekuensi: `public/fonts/plus-jakarta-sans.woff2` dihapus; `tools/fetch-fonts.mjs` diperbarui. Dokumen/screenshot lama masih menyebut Plus Jakarta Sans.
- Status: Diterima
