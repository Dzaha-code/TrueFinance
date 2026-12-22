# Changelog

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/), versi mengikuti [SemVer](https://semver.org/lang/id/).

## [Unreleased]

### Diubah
- **Versi hub & MCP disamakan:** konstanta `VERSION` di `server/hub.mjs` dan
  `tools/mcp-server.mjs` dinaikkan ke `0.9.0` agar sama dengan `package.json`
  (sebelumnya masih `0.6.0`).
- **Struktur repo & dokumentasi dirapikan:** `.gitattributes` menormalkan semua berkas
  teks ke LF dan menandai biner; `.editorconfig`; indeks dokumen
  [docs/README.md](docs/README.md); [CONTRIBUTING.md](CONTRIBUTING.md),
  [SECURITY.md](SECURITY.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), template
  issue/PR, dan Dependabot; CI menambahkan `smoke`, `permissions`, `concurrency`, dan
  ringkasan ukuran build; metadata `package.json` (repository, bugs, engines).
- **Dokumen status diselaraskan ke rilis 0.9.0:** `README.md`, `docs/ROADMAP.md`,
  `docs/BACKLOG.md`, `docs/BRANCHES.md`, `docs/MAINTENANCE.md`, `docs/SYNC.md`,
  `docs/ARCHITECTURE.md`, `docs/NEWS.md`, `docs/UX-REVIEW.md`, dan `docs/memory/*`
  tidak lagi menyebut CI belum ada, tes masih 54, atau shell Tauri belum dibuat.
- **Lisensi:** ditambahkan [LICENSE](LICENSE) proprietary (*all rights reserved*) sesuai
  pernyataan yang sudah ada di README — belum lisensi open source.

## [0.9.0] — 2026-12-19

Sistem cadangan dibuat tahan banting: ber-checksum, tervalidasi, dan punya titik pulih lokal.

### Ditambahkan
- **Envelope backup ber-checksum** (`src/domain/backupFile.ts`): format `truefinace-db` v2
  dengan SHA-256 atas JSON kanonik. File yang berubah setelah dibuat ditolak sebelum
  menyentuh penyimpanan. File lama `kind: truefinace.db` tetap dibaca.
- **Validasi isi**: id ganda, nominal bukan bilangan bulat, transfer tanpa tujuan,
  tanggal tidak valid, dan versi skema di luar jangkauan ditolak; akun/kategori yang
  hilang hanya diperingatkan.
- **Snapshot lokal** (`src/data/snapshots.ts`): maksimal 6 salinan, dibuat harian dan
  sebelum pemulihan/impor/reset/sinkronisasi. Penyimpanan penuh membuang yang paling
  lama lebih dulu, dan isi yang sama tidak disimpan dua kali.
- **Pulihan cepat** di Pengaturan: daftar snapshot dengan waktu, jumlah transaksi, dan
  ukuran; bisa dipulihkan atau dihapus satu per satu.
- **Karantina**: database yang gagal dibaca dipindah ke `truefinace.db.rusak` (tidak
  dihapus), dan Pengaturan menawarkan unduhannya.
- **ErrorBoundary** dengan tombol muat ulang, pulihkan snapshot terakhir, dan unduh
  detail error — supaya layar putih tidak lagi jadi jalan buntu.
- `tools/backup-e2e.mjs`: 8 pemeriksaan di browser sungguhan (snapshot otomatis,
  pemulihan snapshot, pemilihan file, verifikasi checksum, isi benar-benar tersimpan).

### Diubah
- Ekspor memakai `saveFile()`: Web Share bila tersedia, lalu unduhan. Pesannya jujur
  ("file dibuat", bukan "tersimpan") dan ada tombol **Salin JSON** sebagai jalan lain.
- Pemulihan mempertahankan pengaturan perangkat (PIN, tema, mode privasi, bahasa).
- `saveDb()` mengembalikan hasil; kegagalan penyimpanan memunculkan spanduk di semua
  halaman, dan snapshot tertua dibuang sebelum menyerah.
- Kegagalan penulisan tidak lagi melempar error dari dalam effect React.

### Diukur
- 68/68 tes (sebelumnya 54) · 8/8 pemeriksaan backup-e2e · e2e 13 tangkapan, 0 error ·
  audit slop 0 temuan di 5 halaman, dua tema.

### Perbaikan UI & hub
- **Tirai dialog di tema gelap tidak lagi putih.** `.overlay` memakai
  `color-mix(var(--ink) 42%)`, sedangkan `--ink` di tema gelap justru `#eef3ee`.
  Sekarang ada `--scrim` sendiri: `rgb(20 23 15 / 42%)` (terang) dan
  `rgb(0 0 0 / 62%)` (gelap).
- **Layar kunci menerima keyboard fisik.** Angka langsung masuk, `Backspace`
  menghapus satu digit (tombol ⌫ ikut berubah, dulu menghapus semua), `Enter`
  membuka, `Ctrl+V` menempel PIN. Ditambah jeda 30 detik setelah 5 PIN salah,
  disimpan di `sessionStorage` agar muat ulang tidak mereset hitungan.
- **Hub bisa dinyalakan satu klik.** Perintah Rust `hub_start` menjalankan
  `server/hub.mjs` tanpa jendela terminal, menunggu `/health`, lalu meminta kode
  pasangkan dan menampilkan alamat LAN + 6 angka dengan tombol salin. Di peramban
  biasa tombol berubah menjadi "Salin perintah hub" karena halaman web tidak boleh
  menyalakan proses. Instruksi `npm run hub` di Pengaturan dan Berita diganti tombol.
- **Hub kini ikut terbundel di aplikasi.** `bundle.resources` memaketkan `server/`,
  `src/`, dan `dist/` sehingga aplikasi terpasang tidak lagi butuh folder proyek;
  data hub pindah ke folder data aplikasi agar tidak hilang saat pembaruan.
- **Perbaikan path verbatim (penyebab hub gagal di build).** Tauri memberi path
  `\\?\C:\...`; Node menafsirkan awalan itu sebagai UNC dan mati dengan
  `EISDIR: lstat 'C:'`. Terbukti lewat percobaan langsung (path verbatim gagal,
  path biasa jalan). Sekarang awalan `\\?\` dibuang sebelum diteruskan ke proses.
- **Keluaran hub tidak lagi dibuang.** `stdout`/`stderr` ditulis ke `hub.log` di
  folder data, dan 5 baris terakhirnya ikut ditampilkan saat hub tidak menjawab
  15 detik — jadi kegagalan bisa dijelaskan, bukan cuma "belum menyala".
- **Sekali klik langsung tersambung.** Dialog hub punya tombol "Sambungkan komputer
  ini" yang memanggil `pairWithHub` dengan kode yang baru dibuat.
- **Celah navigasi 861–900 px ditutup**: rail disembunyikan di ≤900 px tetapi
  bottom-nav baru muncul di ≤860 px, sehingga selebar itu tidak ada navigasi.
- **Inset sistem HP**: bar atas memakai `--safe-top` dan bottom-nav `--safe-bottom`,
  jadi jam/baterai/sinyal tidak lagi menimpa tombol Catat. Ada blok override di
  akhir `styles.css` karena `.topnav { padding: 12px 14px }` di breakpoint kecil
  menimpa `padding-top` yang lebih awal.

### Diuji
- `tools/ui-fixes-check.mjs` — 11/11: tirai gelap, tombol hub ada, instruksi
  terminal hilang, layar kunci muncul, ketikan angka/Backspace/Enter, PIN benar
  membuka, 5 PIN salah memicu jeda.
- `tools/desktop-hub-check.mjs` — 5/5 di exe hasil build: aplikasi tampil, tombol
  hub ada, hub menyala (`http://192.168.1.9:5277`), kode 6 angka tampil
  (`328 897`), `/health` menjawab.
- `tools/mobile-shell-check.mjs` — 7/7 pada 390×844 dan 880×700.

### Kemasan (build sungguhan, 19 Des 2026)
- **Windows x64**: `truefinace.exe` **5,93 MB**, profil release (LTO, `opt-level = "s"`,
  `strip`). Installer NSIS `TrueFinace_0.9.0_x64-setup.exe` **1,93 MiB**
  (ikut membawa `server/`, `src/`, `dist/` untuk hub).
- **Windows ARM64**: `aarch64-pc-windows-msvc` — exe **5,20 MB**, installer NSIS
  `TrueFinace_0.9.0_arm64-setup.exe` **1,78 MiB**; kompilasi 3m 19s.
- **Android**: APK release **6,60 MB** bertanda tangan V2 (RSA 4096, sertifikat
  `CN=TrueFinace`), AAB Play Store **4,27 MB**; APK debug untuk diagnosis (ukurannya
  tidak stabil, pernah 118 MB dan 229 MB karena simbol). `versionName=0.9.0`,
  `versionCode=9000`.
- Crate Rust dipecah menjadi `lib.rs` + `main.rs` (`crate-type = ["staticlib",
  "cdylib", "rlib"]`, `#[cfg_attr(mobile, tauri::mobile_entry_point)]`) karena target
  mobile menolak paket tanpa library target — penyebab kegagalan build pertama.
- `package.json` mendapat script `tauri`; Gradle memanggil `npm run tauri` dan gagal
  dengan `Missing script: "tauri"` tanpa itu.
- Ikon aplikasi dibuat ulang dari master 1024 px (`tools/make-icon.mjs`, tanpa
  dependensi), lalu `tauri icon` menghasilkan `icon.ico` multi-ukuran dan mipmap
  Android — ikon lama hanya 1 KB dan tidak layak untuk installer.
- **Tombol back Android**: Tauri 2.13.1 sudah memanggil `goBack()` saat webview bisa
  mundur; celahnya hanya sheet. `Sheet` sekarang mendorong satu entri riwayat dan
  menutup diri saat `popstate`, jadi back menutup dialog lebih dulu.
  `tools/back-button-check.mjs` menguji 6 hal di build sungguhan (6/6 lulus: sheet
  tertutup, halaman tidak berpindah, entri riwayat dibersihkan).
- Resep build lengkap: [docs/ANDROID.md](docs/ANDROID.md).
## [0.8.1] — 2026-12-19

Sisa temuan Impeccable: font yang terlalu umum, kontras monogram, dan heading tour.

### Diubah
- **Font UI: Plus Jakarta Sans → Instrument Sans** (ADR-018). Plus Jakarta adalah
  salah satu huruf paling sering dipakai generator UI, jadi namanya sendiri sudah
  menjadi sinyal "template" (audit tetap menandainya di 97–99 % teks). Instrument Sans
  satu superfamili dengan Instrument Serif, punya tabular figures, dan metriknya hampir
  sama (teks 13 px: 212 px vs 213 px) sehingga layout tidak bergeser. Berkas font lama
  dihapus; `tools/fetch-fonts.mjs` diperbarui.
- **Judul dialog tour** naik dari `h3` ke `h2` dan memakai Instrument Serif, jadi
  halaman tidak lagi melompat dari `h1` ke `h3`.

### Diperbaiki
- **Monogram bank/e-wallet** memakai teks putih di atas warna merek: DANA 3,5:1 dan
  warna akun kustom 3,6:1. `src/lib/color.ts` sekarang memilih putih atau hijau-gelap
  berdasarkan kontras; hasil terukur 4,6–6,5:1.
- **Ringkasan berita berisi HTML mentah** (The Guardian mengirim HTML yang di-escape).
  `stripHtml` sekarang men-decode entitas lebih dulu, baru membuang tag. Terverifikasi:
  8 dari 8 ringkasan Guardian bersih.
- **Chip sumber berita** tidak lagi menumpuk tiga baris saat 13 sumber aktif; baris
  chip digeser mendatar.

### Diukur
- `tools/slop-check.mjs` (kini termasuk halaman **akun**): **0 temuan** di 5 halaman,
  tema gelap dan terang.
- 54/54 tes · kontras 23/23 · e2e 13 tangkapan 0 error · news-facets lulus.
## [0.8.0] — 2026-12-19

Slop pass: tipografi, kontras, kartu bersarang, dan saringan berita.

### Ditambahkan
- **Berita: cakupan + bahasa.** `SOURCES` di `server/news.mjs` sekarang punya `scope`
  (lokal/internasional) dan `lang` (id/en). 12 sumber: 5 Indonesia lokal, 2 Indonesia
  internasional (Antara Dunia, Kontan Global), 5 English internasional (BBC Business,
  The Guardian, CNBC World, NYT Business, MarketWatch).
- Dua saringan bertingkat di halaman Berita (`Cakupan`, `Bahasa`) dengan chip sumber
  yang ikut menyempit. Kombinasi yang tidak punya sumber (English + Lokal) menampilkan
  penjelasan dan dua tombol pindah, bukan daftar kosong.
- `tools/slop-check.mjs`: audit DOM (teks < 11 px, kontras, kartu bersarang, lompatan
  heading, baris > 80 karakter, porsi font) untuk kedua tema.
- `tools/news-facets.mjs`: uji saringan cakupan/bahasa, atribut `lang`, dan urutan heading.

### Diperbaiki
- **Teks fungsional 10,2–10,9 px dinaikkan**: label `th`, `.stat-label`, `.tag` insight,
  `.flow .lbl`, `news-tag`, `news-count`, label field, dan label bulan di Laporan.
  Semua teks sekarang ≥ 11 px; label mikro 12 px.
- **Kontras teks samar**: `--text-faint` 3,9:1 → 5,5:1 (gelap) dan 3,3:1 → 4,9:1 (terang).
  `tools/contrast.mjs` sekarang menguji keduanya pada 4,5:1, bukan 3:1.
- **Kartu di dalam kartu dihapus**: `.panel` transparan (halaman duduk di kanvas, rail
  tetap mengambang), `.insight` jadi baris bergaris pemisah tanpa bingkai.
- **Satu font untuk semuanya dihapus**: override `--display: var(--font-sans)` dibuang.
  Instrument Serif kembali untuk `h1` halaman, judul sheet, dan judul bulan; angka tetap
  Plus Jakarta Sans lewat `--num`. Porsi font 100 % → 99 % sans / 1 % serif.
- **Baris terlalu panjang**: `max-width` pindah dari `ch` ke `em` (34–36em ± 70–78
  karakter); daftar berita dua kolom di ≥ 1120 px.
- **Heading berita h1 → h3** diperbaiki jadi `h2`.
- Kartu metrik: isi sekarang menempel atas (bukan mengambang di tengah) dan catatan
  kosong tidak lagi menggantung di dasar kartu.
- HP: kontrol berita tidak lagi memakan enam baris — saringan tetap terlihat, chip sumber
  digeser satu baris.

### Diukur
- `tools/slop-check.mjs`: **160 → 0 temuan** (beranda 38, laporan 24, berita 82,
  pengaturan 16) pada tema gelap dan terang.
- `npm test` 54/54 · `tools/contrast.mjs` 23/23 · `tools/e2e.mjs` 13 tangkapan, 0 error ·
  sync · mcp · pair · news · news-nohub · tour-guard · news-facets semua lulus.

## [0.7.3] — 2026-12-19

Audit kualitas penuh (Lighthouse, aksesibilitas, performa) dan perbaikan awal.

### Diukur
- Lighthouse pada build produksi: **accessibility 100 · best-practices 100 · SEO 91 · performance 61**.
  Catatan penting: performance 61 diukur pada layar sambutan yang memakai WebGL, di Chrome headless
  dengan renderer perangkat lunak (SwiftShader) — TBT 168 s dan speed-index 9,5 s adalah artefak
  rendering tanpa GPU, bukan angka perangkat nyata. FCP/LCP 0,8 s dan CLS 0,001 tetap valid.
- Penyebab utama beban awal: seluruh kode WebGL (GradientASCII + ASCIIText + FallingText) ikut di
  bundel utama, padahal hanya dipakai layar sambutan.

### Diperbaiki
- **Layar sambutan dipisah dari bundel utama** (`React.lazy` + `Suspense` di `Onboarding.tsx`).
  Chunk utama 431 kB → **402,6 kB** (gzip 134 → 120 kB), sambutan jadi chunk sendiri 39,8 kB yang
  hanya diunduh pengguna baru.
- **`prefers-reduced-motion` benar-benar dihormati**: latar WebGL tidak dirender sama sekali,
  diganti gradien statis yang setara. Sebelumnya animasi tetap jalan.
- `meta description` ditambahkan (SEO 91 → penyebab utama tersisa hanya `robots.txt`, yang memang
  tidak relevan untuk aplikasi lokal yang tidak untuk diindeks).

### Diuji (semua dijalankan ulang)
| Rangkaian | Hasil |
|---|---|
| `npm run typecheck` | 0 error |
| `npm test` | 54/54 lulus |
| `tools/contrast.mjs` | 23/23 pasangan lulus |
| `tools/e2e.mjs` | 13 tangkapan layar, 0 error console, privasi menyamarkan, Quick Add tersimpan |
| `tools/sync-test.mjs` | lulus (pasang 2 perangkat, 401 untuk token palsu) |
| `tools/mcp-test.mjs` | lulus (5 tool, tulis transaksi, data lama utuh) |
| `tools/pair-e2e.mjs` | lulus (pasang lewat UI, data tidak berubah) |
| `tools/news-test.mjs` | lulus (5 sumber, cache, filter) |
| `tools/news-nohub.mjs` | lulus (25 item; hub di :5277 terdeteksi otomatis) |

## [0.7.2] — 2026-12-19

Pedoman antarmuka web diterapkan, lalu audit aksesibilitas dan interaksi dijalankan.

### Diterapkan
- **Web Interface Guidelines** (Vercel) sebagai acuan audit: fokus keyboard, kontras,
  target sentuh, `color-scheme`, dan `overscroll-behavior`.

### Diperbaiki (hasil audit `web-design-guidelines`)
- `theme-color` belum ada → ditambahkan di `index.html` dan diperbarui otomatis saat tema berganti, jadi bilah browser/status bar HP ikut warna kanvas.
- `color-scheme` belum diset per tema → `:root` light, `[data-theme='dark']` dark; scrollbar, `<select>`, dan date picker bawaan tidak lagi putih di tema gelap.
- `touch-action: manipulation` pada tombol/tautan/input untuk menghapus jeda double-tap; `-webkit-tap-highlight-color: transparent` menghapus kilatan biru.
- `overscroll-behavior: contain` pada `.sheet` dan `.overlay` supaya men-scroll di dalam panel tidak merembet ke halaman di belakangnya.
- `.input:focus { outline: none }` **dipertahankan** dengan alasan tertulis: ada cincin `box-shadow` 3 px sebagai pengganti, dan aturan `:focus-visible` global tetap menambahkan outline untuk keyboard.

## [0.7.1] — 2026-12-19

Perbaikan berita tanpa hub, standar tipografi, dan rencana sinkronisasi akun.

### Diperbaiki
- **Berita tidak terbuka tanpa hub.** `resolveHub()` sekarang mencoba berurutan: konfigurasi sinkronisasi → alamat tersimpan → origin sendiri → `http://<host>:5277` → `localhost:5277` → `:5390`, masing-masing dengan uji `/health` 1,6 detik. Sebelumnya hanya origin sendiri, sehingga aplikasi di port 5274 tidak pernah menemukan hub di 5277.
- **Berita tetap bisa dibaca walau hub mati.** Parser RSS dipindah ke `src/lib/rss.ts` dan dipakai bersama hub + browser. Tanpa hub, halaman mengambil **Antara** langsung (satu-satunya media yang mengirim `Access-Control-Allow-Origin`), dengan banner jujur bahwa media lain diblokir browser.
- Keadaan "hub tidak ditemukan" tidak lagi menjadi jalan buntu: ada tombol **Cari hub lagi**, tombol muat ulang, dan kolom alamat manual.
- Kartu catatan menampilkan 3 insight (dulu 2) supaya tidak menyisakan ruang kosong.

### Ditambahkan
- **`docs/DESIGN-STANDARDS.md`**: skala huruf (12/13/15/17/20/24 px + display), jarak 4 px, radius 32/24/16/999, aturan warna dan gerak, tabel "dari library mana" (shadcn, React Bits, cult-ui, Magic UI, Aceternity, Motion Primitives, animate-ui, coss, Kibo), dan daftar 10 tanda "AI slop" beserta status repo.
- Token `--text-*`, `--dur-*`, `--ease-out`; fokus keyboard 2 px di semua elemen interaktif; `tabular-nums` untuk angka; `text-wrap: balance/pretty`; transisi 120–260 ms hanya pada warna/transform.
- **`docs/CLOUD-SYNC.md`**: rencana akun + sinkronisasi ala `flexstudy-dashboard` (Supabase, email OTP, satu baris `tf_state` per pengguna, RLS siap pakai). Belum diimplementasikan — menunggu kunci project.

### Catatan
- Library desain tidak dipasang sebagai dependensi: repo tetap CSS tulisan tangan + komponen sendiri (ADR-002). Yang diambil adalah aturannya, bukan paketnya.

## [0.7.0] — 2026-12-19

Halaman Berita ekonomi & keuangan, diambil lewat hub dari RSS publik.

### Ditambahkan
- `server/news.mjs`: pembaca RSS tanpa dependensi dan **tanpa kunci API**. Lima sumber: CNBC Indonesia (pasar), Kontan (investasi), Antara (ekonomi), Katadata, Tempo (bisnis). Ambil paralel, timeout 9 detik per sumber, dedupe URL+judul, cache 5 menit.
- `GET /api/news` di hub: `limit`, `sumber`, `paksa`. Tidak butuh token — isinya berita publik, dan HP harus bisa membacanya walau belum dipasangkan.
- Halaman **Berita** (`#/berita`): chip filter per media dengan jumlah item, "Muat 25 lagi", waktu relatif, ringkasan, tautan `rel="noopener noreferrer"`, skeleton saat memuat, keadaan kosong/error, dan kolom alamat hub bila aplikasi tidak dibuka dari hub.
- Titik masuk: ikon koran di rail (desktop) dan ikon di bar atas (HP). Alamat hub diambil dari konfigurasi sinkronisasi, `localStorage['truefinace.hub']`, atau `location.origin` bila dilayani hub.
- `npm run mcp:demo` — percakapan MCP yang bisa dibaca manusia.

### Diuji
- `tools/news-test.mjs`: 5 sumber hidup, 30 item, 147 ms; panggilan kedua 13 ms (cache); filter `sumber=kontan` benar.
- `tools/news-e2e.mjs`: halaman memuat 25 item, 5 chip sumber, tautan http, filter Kontan 24 item semuanya Kontan, overflow HP 0 px, 0 error console.
- `tools/mcp-demo.mjs`: saldo Rp 9.801.500 → catat "18rb" → saldo turun tepat Rp 18.000.

### Catatan
- Hanya judul + ringkasan; membaca penuh membuka situs media.
- **Bisnis.com** (403) dan **Bank Indonesia** (bukan RSS) tidak dipakai.
- CSP Tauri belum mengizinkan hub (`connect-src 'self'`); perlu ditambah saat packaging — lihat [docs/NEWS.md](docs/NEWS.md).

## [0.6.0] — 2026-12-19

Sinkronisasi antarperangkat lewat hub lokal, plus server MCP untuk agen AI.

### Ditambahkan
- **TrueFinace Hub** (`server/hub.mjs`, `npm run hub`): server di komputer sendiri yang menyimpan satu `server/data/db.json`, menyajikan `dist/` untuk HP, dan menyediakan endpoint sinkronisasi.
- **Pemasangan perangkat dengan kode**: kode 6 angka sekali pakai (10 menit, maksimal 6 percobaan/5 menit/IP). Kode pertama hanya bisa diminta dari komputer hub; perangkat berikutnya meminta kode dari perangkat yang sudah tersambung. Tiap perangkat menerima token 24 byte (hub hanya menyimpan hash SHA-256).
- **Penggabungan data** (`src/domain/merge.ts`): per `id`, `updatedAt` terbaru menang, tie-break deterministik (komutatif & idempoten), soft delete ikut tersinkron. Preferensi tampilan + PIN tetap lokal; hanya bahasa dan target yang dibagi.
- **Kartu Sinkronisasi** di Pengaturan: alamat hub, kode, cek hub, pasangkan, sinkron sekarang, kode perangkat baru, daftar perangkat + lepas, putuskan.
- **Mesin sinkronisasi** (`useSyncEngine`): tarik tiap 8 detik/saat tab aktif, dorong ~1,2 detik setelah berubah, tarik saat fokus, dan bisa dipicu manual. Tidak ada loop tulis karena sidik jari isi dibandingkan sebelum kirim.
- **Server MCP** (`tools/mcp-server.mjs`, `npm run mcp`): `finance_summary`, `list_accounts`, `list_transactions`, `add_transaction`, `list_budgets` lewat stdio JSON-RPC, memakai logika domain yang sama dengan aplikasi.
- Dokumentasi: [docs/SYNC.md](docs/SYNC.md), [docs/MCP.md](docs/MCP.md), ADR-016 & ADR-017. Versi tampil di Pengaturan diambil dari `package.json` saat build.

### Diuji
- `tests/merge.test.ts` (8 tes): tanpa kehilangan data, idempoten, komutatif, LWW, soft delete, settings tidak bocor.
- `tools/sync-test.mjs`: pasang 2 perangkat, gabung 218 → 219 transaksi, revisi stabil saat push ulang, token/kode palsu ditolak 401.
- `tools/mcp-test.mjs`: handshake, 5 tool, ringkasan Rp 9.801.500, `add_transaction` 25rb tersimpan, 218 transaksi lama utuh.
- `tools/pair-e2e.mjs`: isi form di UI → "Tersambung", token tersimpan, data 218 transaksi/5 akun tetap utuh dan hub menerima data yang sama; 0 error console, overflow HP 0 px.

### Catatan
- Sinkronisasi **mati secara default** dan hanya berjalan di LAN. Belum ada relay cloud / E2E encryption; lihat ADR-016 untuk alasannya.
- Penghapusan permanen budget/target/utang belum punya tombstone, jadi bisa muncul kembali dari perangkat lain.

## [0.5.1] — 2026-12-19

Perbaikan dari laporan pemilik: panduan menghapus akun, bento berlubang, perpindahan halaman kaku.

### Diperbaiki
- **Panduan tidak lagi menimpa akun.** Langkah penutup dulunya selalu memanggil `startFresh()`, termasuk saat pengguna sudah membuat akun sendiri. Sekarang:
  - kalau data bukan data contoh (`meta.demo === false`), langkah penutup berbunyi "Panduan selesai" dengan satu tombol **Selesai** — tidak ada data yang disentuh;
  - kalau masih data contoh, tombol "Atur akunku sekarang" membuka **konfirmasi** lebih dulu ("Ya, kosongkan & mulai" / "Batal");
  - `finishSetup()` juga menolak berjalan bila bukan data contoh (pengaman ganda).
- **Bento berlubang.** `align-items: start` membuat kartu pendek menggantung dan menyisakan latar kosong. Sekarang baris di-`stretch`, kartu jadi flex kolom, dan tiga metrik (pemasukan, pengeluaran, sorotan) disusun dalam grid kanan setinggi kartu saldo. Semua baris terukur **0 px selisih** pada 1440 px.
- **Strip akun terpotong** di desktop: chip kini membungkus ke baris berikutnya (bukan terpotong di tepi kartu); di HP menjadi kartu kecil dua kolom.
- **Kartu metrik kosong**: ditambah sparkline 7 hari (hijau untuk masuk, koral untuk keluar) atau catatan singkat bila belum ada angkanya.
- **Arus kas & catatan saat belum ada data**: tidak lagi berupa balok rata atau ruang kosong menggantung — ada penjelasan singkat dan tiga langkah awal.
- **Sorotan "Yang ditabung"** kini menampilkan chip target (`target 20%`) dan meter di bawah, tidak lagi menyisakan blok hijau kosong.

### Ditambahkan
- **Animasi perpindahan halaman**: konten rute dibungkus `.page` ber-`key`, animasi `page-enter` 340 ms (fade + naik 12 px) dan kartu bento menyusul dengan jeda 20–40 ms. Nonaktif otomatis pada `prefers-reduced-motion`.
- `tools/tour-guard-test.mjs` — memastikan panduan tidak mengubah data pengguna dan bento tidak berlubang.
- `tools/dash-states.mjs` — tangkapan beranda untuk keadaan kosong, berisi, dan HP 390 px.

### Catatan
- Data yang sudah terlanjur terhapus oleh versi 0.5.0 tidak bisa dipulihkan dari aplikasi; kalau ada backup JSON/terenkripsi di Pengaturan, pulihkan dari sana.
- Build exe/APK tetap ditahan sampai pemilik menyetujui.

## [0.5.0] — 2026-12-19

Redesign total mengikuti DESIGN.md (bento, kanvas hangat, kartu putih, ink + satu aksen hijau).

### Ditambahkan
- **Token DESIGN.md**: canvas/panel/surface/border/text/ink/accent (+ varian gelap) dan warna semantik income/expense/transfer/warning/danger. Nama token lama dipetakan sebagai alias agar komponen lama tetap jalan.
- **Shell baru**: rail ikon 64px berbentuk kapsul, panel radius 32, top bar dengan navigasi pil (aktif = pil ink), tombol utama **ink** dan tombol sorotan **accent**.
- **Beranda bento 12 kolom**: kartu saldo besar + strip akun + CTA, kartu pemasukan/pengeluaran, **satu** kartu sorotan hijau (persen ditabung), arus kas 7 hari, budget, catatan, dan tabel aktivitas.
- **Layout HP** satu kolom dengan bottom nav + FAB aksen; tabel aktivitas dipangkas ke keterangan + nominal.
- **Galeri `/design`** (route `#/design`, tautan dari Pengaturan): swatch semua token, skala tipografi, tombol, chip/badge/progress, input, kartu default & sorotan, baris transaksi, toast, keadaan kosong — dengan tombol Terang/Gelap.
- **Skrip kontras** `node tools/contrast.mjs`: 23 pasangan warna DESIGN.md diperiksa WCAG (gagal → exit 1).

### Diperbaiki
- Saldo besar tidak ikut mode privasi karena melewati komponen `Money`; sekarang memakai `Money split` sehingga tetap tersamarkan (`Rp ★.#≠☆.≠☆★`).
- Angka kembali memakai sans tebal (700) sesuai DESIGN.md, bukan serif.
- Bar grafik arus kas sempat tak terlihat (tinggi persen pada grid auto) → sekarang px tetap dan warna trek lebih kontras di tema gelap.
- Skrip verifikasi: seed data contoh tidak lagi menimpa localStorage tiap muat ulang, dan tour ditandai selesai sebelum memotret agar tangkapan layar bersih.

### Catatan
- `docs/DESIGN.md` dari pemilik belum disalin ke repo; token dan aturannya sudah diterapkan di `src/styles.css`.
- Build exe/APK tetap ditahan sampai pemilik menyetujui desain.
## [0.4.0] — 2026-12-19

Panduan berpemandu + jalan kembali.

### Ditambahkan
- **Tour 12 langkah** yang menyorot tiap bagian (saldo, ringkasan, budget, insight, tambah cepat, riwayat, akun, tab rencana, budget kategori, aset, laporan, pengaturan) dengan penjelasan alasannya.
- Tour berjalan otomatis sekali setelah memuat data contoh, bisa diputar ulang dari **Panduan** di sidebar, bisa dilewati (Esc / tombol), dan bernavigasi dengan panah kiri-kanan.
- Langkah penutup **"Saatnya atur akunmu"**: tombol *Atur akunku sekarang* mengosongkan data contoh lalu membuka onboarding akun milik pengguna.
- **Tombol Kembali** di setiap langkah onboarding (akun → kategori → PIN → kembali ke sambutan).
- **Keluar dari data contoh** di sidebar (dengan konfirmasi), kapan saja tanpa harus menyelesaikan tour.
- Atribut `data-tour` pada bagian-bagian penting supaya sorotan stabil meski tata letak berubah.

### Catatan
- Kalau area yang disorot tidak ada (mis. belum ada insight karena data masih kosong), kartu panduan tampil di tengah dengan latar gelap.
- Tour menandai `settings.tourDone` supaya tidak muncul lagi otomatis; tombol Panduan tetap bisa memutarnya ulang.
## [0.3.0] — 2026-12-19

Layar sambutan sinematik.

### Ditambahkan
- `GradientASCII` (React Bits, sumber resmi diunduh dari repo) sebagai latar panggung sambutan: glow horizon hijau sesuai palet aplikasi, interaksi kursor + ripple klik.
- `ASCIIText` (React Bits) untuk nama **TrueFinace**, dengan warna mint dan scramble saat kursor mendekat.
- `FallingText` untuk tagline "Dompet, sekaligus kompas keuanganmu." — adaptasi ringan tanpa `matter-js` (fisika sendiri: jatuh, mendarat, dipisah agar tidak menimpa, lalu kembali).
- Panggung sambutan sengaja selalu gelap agar kontras judul konsisten di tema terang maupun gelap; langkah onboarding berikutnya tetap mengikuti tema.

### Catatan teknis
- Kedua komponen WebGL2 baru berjalan jika `webgl2` tersedia; `ASCIIText` punya fallback teks biasa, `GradientASCII` transparan (latar tetap terbaca).
- `prefers-reduced-motion` dihormati: judul tidak beranimasi, tagline ditampilkan statis.
- Bundle naik dari 358 kB → 397 kB (gzip 121 kB) karena dua komponen shader.
## [0.2.0] — 2026-12-19

Redesign menyeluruh menjawab catatan review pemilik.

### Ditambahkan
- Onboarding: banyak akun sekaligus (bank/e-wallet Indonesia), saldo boleh kosong, "Dompet lain".
- Kategori onboarding berupa pilihan nyata (centang, pilih semua, tambah sendiri).
- Akun: field email/username, pemilih 18 bank + 8 e-wallet dengan monogram berwarna, ubah akun (bukan hanya tambah).
- Transfer: buat akun tujuan baru langsung dari form (kasus pinjam uang teman).
- Rencana: tab pill, kategori bisa ditambah, budget berbasis sheet dengan status jelas, input dana target tanpa `window.prompt`, utang dipisah dua arah + arsip tahun→bulan→tanggal.
- Aset: grafik nilai per aset, badge return, urutan nilai/return.
- Mode privasi: angka berubah menjadi bintang/pagar acak lalu menetap (bisa dipicu ulang dengan hover).
- Font lokal: Instrument Serif (display) + Plus Jakarta Sans (UI), tanpa CDN.
- Laporan: header bulan, tren berlegenda, tabel pemasukan dengan porsi.

### Diperbaiki
- Kontras tombol ghost di tema gelap; grafik 7 hari nyaris tak terlihat.
- Label sidebar terpotong; badge "tanpa budget" merah; input budget angka mentah; "−RP" tanpa spasi; `⌘N` → `Ctrl N`.
- Data demo: saldo akun negatif (saldo awal dihitung mundur dari saldo akhir wajar).
- Skrip verifikasi: tema dipaksa eksplisit (auto-dark Chrome sempat membuat hasil uji menyesatkan).

### Catatan
- Mesin build tetap ditahan atas permintaan pemilik: tidak ada exe/APK pada rilis ini.
## [0.1.1] — 2026-12-19

### Ditambahkan
- Shell **Tauri 2** (`src-tauri/`): konfigurasi jendela, CSP ketat, capabilities minimum (`core:default`), satu perintah native `app_info`, ikon aplikasi.
- `domain/scan.ts` — satu lintasan agregasi transaksi untuk Beranda, Laporan, dan insight engine.
- Alat verifikasi: `tools/e2e.mjs` (Chrome DevTools Protocol: screenshot + uji Quick Add), `tools/perf.ts` (50.000 transaksi), `tools/smoke.ts` (data demo), `tools/make-icon.mjs`.
- Skrip: `npm run perf`, `npm run smoke`, `npm run app:check`, `npm run app:build`.

### Diperbaiki
- Insight engine 139 ms → 52 ms pada 50.000 transaksi (target < 100 ms).
- Kontras tombol ghost di tema gelap; grafik 7 hari nyaris tak terlihat di tema gelap.
- Label sidebar terpotong dua baris; badge "tanpa budget" salah warna; input budget menampilkan angka mentah; subtotal harian "−RP" tanpa spasi; pintasan `⌘N` → `Ctrl N`.
- Data demo: saldo akun sempat negatif dan pemasukan lebih kecil dari pengeluaran; sekarang saldo awal dihitung mundur dari saldo akhir yang wajar.

## [0.1.0] — 2026-12-19

Rilis pertama yang bisa dipakai harian (MVP + sebagian v1.0).

### Ditambahkan
- Onboarding 4 langkah dengan opsi data contoh.
- Akun/dompet: bank, e-wallet, tunai, tabungan; saldo awal, 4 digit terakhir, arsip.
- Transaksi: pengeluaran, pemasukan, transfer + biaya admin; ubah, duplikat, hapus dengan undo.
- Quick Add dengan parser nominal `50rb`, `1,5jt`, `2jt500`; chip kategori favorit; `Ctrl/Cmd+N`; simpan & tambah lagi.
- Dashboard: total saldo, ringkasan bulan, budget, insight, transaksi terbaru, grafik 7 hari.
- Riwayat: grup per hari dengan subtotal, pencarian, filter tipe, rentang bulan/semua.
- Rencana: budget per kategori, template 50/30/20, saran dari rata-rata 3 bulan, transaksi berulang (auto/konfirmasi + susul terlewat), target tabungan, dana darurat, utang/piutang.
- Aset: modal, valuasi berkala, alokasi, untung/rugi, kekayaan bersih.
- Laporan: ringkasan bulanan, tren 6 bulan, kategori, ekspor CSV.
- Insight engine 9 aturan dengan alasan dan saran, tanpa menghakimi.
- Keamanan: PIN (hash + salt), auto-lock saat dibuka, mode privasi, backup terenkripsi AES-256-GCM (PBKDF2 310k), restore dengan pratinjau, ekspor JSON.
- Tema terang/gelap/ikuti sistem, layout sidebar desktop dan bottom nav 5 tab di HP.
- 46 tes domain.
