# Standar desain TrueFinace

Dokumen ini menyimpulkan aturan **layout, ukuran huruf, jarak, warna, dan gerak** yang dipakai
repo ini, dengan rujukan ke pola library yang jadi acuan pemilik: shadcn/ui, React Bits,
cult-ui, Magic UI, Aceternity UI, Motion Primitives, animate-ui, coss.com, dan Kibo UI.

Tujuannya satu: hasilnya tidak terasa seperti "AI slop" — tidak serba gradients, tidak serba
rounded besar, tidak semua teks di tengah, dan tidak ada enam ukuran huruf dalam satu layar.

---

## 1. Skala huruf

Satu skala, dipakai di mana-mana. Angka di kiri adalah token di `src/styles.css`.

| Token | Ukuran | Line-height | Tracking | Dipakai untuk |
|---|---|---|---|---|
| `--text-xs` | 12 px / .75rem | 1.5 | 0 | label kecil, meta, badge |
| `--text-sm` | 13 px / .8125rem | 1.55 | 0 | hint, keterangan, isi tabel |
| `--text-base` | 15 px / .9375rem | 1.6 | 0 | teks utama |
| `--text-lg` | 17 px / 1.0625rem | 1.45 | -0.01em | judul kartu penting |
| `--text-xl` | 20 px / 1.25rem | 1.3 | -0.02em | judul bagian |
| `--text-2xl` | 24 px / 1.5rem | 1.2 | -0.03em | judul halaman |
| display | clamp(24→32 px) | 1.15 | -0.035em | judul halaman + angka saldo |

Aturan:

- **Maksimal 4 ukuran per layar.** Judul, teks, kecil, angka besar. Menambah ukuran kelima
  hampir selalu tanda desain belum diputuskan.
- **Tracking mengecil saat huruf membesar.** Di bawah 14 px pakai 0 atau +0.02em; di atas
  24 px pakai -0.03em sampai -0.045em.
- **Angka selalu `tabular-nums`.** Saldo di kolom berbeda harus lurus.
- **Jangan memakai font display/serif untuk angka.** Di repo ini serif hanya untuk aksen
  pemasaran (halaman sambutan), bukan untuk nominal.

## 2. Jarak dan layout

Skala 4 px: `4 · 8 · 12 · 16 · 20 · 24 · 32`.

| Hal | Nilai |
|---|---|
| Padding kartu | 20 px (22 px di layar ≥ 1280) |
| Jarak antar kartu | 16 px (12 px di HP) |
| Jarak judul → isi | 12 px |
| Jarak antar baris daftar | 12–16 px |
| Lebar baris teks | maksimum 66 karakter (`max-width: 66ch`) |
| Lebar konten | 1200 px, sisanya margin |
| Grid | 12 kolom; bento memakai span 3/4/5/7 |
| Radius | 32 px panel, 24 px kartu, 16 px input, 999 px chip |
| Garis | 1 px `--border`, bukan bayangan |

Aturan:

- **Jangan menarik garis di antara semua hal.** Pemisah hanya di daftar yang benar-benar
  berderet (transaksi), bukan di setiap kartu.
- **Jangan memusatkan teks lebih dari satu baris.** Teks paragraf rata kiri; pusatkan hanya
  keadaan kosong dan angka utama.
- **Satu kartu sorotan per layar.** Di beranda hanya "Yang ditabung" memakai latar aksen.

## 3. Warna

- Satu aksen (`--accent #3FD07F`) untuk satu hal penting per layar. Sisanya netral.
- Warna semantik hanya untuk makna: pemasukan hijau tua, pengeluaran koral, transfer biru,
  peringatan kuning tua, bahaya merah. Jangan memakai merah untuk hal yang bukan bahaya.
- **Tidak ada gradient pada teks**, tidak ada glassmorphism di seluruh layar, tidak ada
  bayangan berlapis. Kaca hanya di panel yang memang mengambang (sheet, toast).
- Kontras minimum WCAG AA: 4.5:1 untuk teks normal, 3:1 untuk elemen fokus.
  Jalankan `node tools/contrast.mjs` (23 pasang warna, semuanya lulus).

## 4. Gerak

| Durasi | Dipakai untuk |
|---|---|
| 120 ms | tekan tombol, hover kecil |
| 180 ms | ganti warna, buka chip |
| 260 ms | masuknya kartu, pindah halaman |
| 340 ms | transisi halaman penuh (maksimum) |

- Hanya `opacity` dan `transform`. Jangan menganimasikan `width`, `height`, `top`, atau `filter` di daftar panjang.
- Satu arah, tanpa memantul (`cubic-bezier(.2,.7,.3,1)`), tidak ada `linear` untuk UI.
- `prefers-reduced-motion: reduce` mematikan semuanya.
- Animasi showpiece (ASCII di halaman sambutan) hanya **satu** di seluruh aplikasi.

## 5. Yang diambil dari library acuan

| Sumber | Yang dipakai | Yang sengaja tidak dipakai |
|---|---|---|
| **shadcn/ui** | cincin fokus 2 px, border 1 px, `data-state`/`aria-pressed` untuk keadaan, radius konsisten | menyalin tema default (terlalu abu-abu), dropdown serba portal |
| **React Bits** | `GradientASCII` + `ASCIIText` hanya di halaman sambutan | animasi teks di dalam aplikasi kerja |
| **cult-ui / Kibo UI** | kepadatan daftar, baris tabel yang rapi, chip filter | komponen dekoratif yang menambah tinggi tanpa isi |
| **Magic UI / Aceternity** | satu kartu sorotan, aksen hijau tipis, angka besar yang tenang | border bergerak, grid berkilau, teks gradient |
| **Motion Primitives / animate-ui** | transisi halaman 340 ms, hover 1 px, `layout` untuk tab | spring berlebihan, animasi saat scroll di aplikasi |
| **coss.com** | pembatasan: satu aksen, tanpa ornamen, tipografi rapat | gaya korporat yang terlalu datar |

## 6. Daftar periksa "AI slop"

Tanda yang harus dihindari, dan status repo ini:

| Tanda | Status |
|---|---|
| Gradient ungu-biru di mana-mana | tidak dipakai |
| Semua sudut radius 24 px termasuk tombol kecil | radius bertingkat: 32/24/16/999 |
| Enam ukuran huruf dalam satu layar | 4 ukuran + display |
| Teks paragraf di tengah | rata kiri, `max-width` 34em (± 70 karakter) |
| Emoji sebagai ikon | ikon SVG 1.5 px, monogram bank |
| Bayangan di setiap kartu | hanya garis 1 px |
| Kontras teks abu muda di atas putih | minimal 4.5:1, diuji skrip |
| Animasi di semua elemen | hanya opacity/transform, 120–340 ms |
| Label huruf besar di semua tempat | hanya label mikro (`.stat-label`, `th`) 12 px |
| Satu keluarga huruf untuk semua teks | sans untuk UI/angka, serif untuk judul |
| Tombol "Learn more" tanpa tujuan | setiap tombol punya aksi nyata |

## 7. Skill yang dipasang

Empat skill dari skills.sh dipasang ke agen (level akun, dipakai semua agen di akun ini):

| Skill | Sumber | Kegunaan |
|---|---|---|
| `web-design-guidelines` | `vercel-labs/agent-skills` | 191 aturan Web Interface Guidelines + format temuan `file:line` |
| `impeccable` | `pbakaus/impeccable` | polesan detail UI (jarak, hierarki, konsistensi) |
| `review-animations` | `emilkowalski/skills` | menilai gerak: durasi, easing, interruptible |
| `web-quality-audit` | `addyosmani/web-quality-skills` | audit kualitas menyeluruh (performa, aksesibilitas) |

Hasil audit pertama terhadap repo ini:

| Temuan | Tindakan |
|---|---|
| `theme-color` tidak ada | ditambahkan di `index.html`, diperbarui di `useTheme()` saat tema berganti |
| `color-scheme` belum diset per tema | `:root` light, `[data-theme='dark']` dark — scrollbar & kontrol bawaan ikut gelap |
| tidak ada `touch-action` | `manipulation` pada tombol/tautan/input, `-webkit-tap-highlight-color: transparent` |
| sheet bisa "merembet" scroll | `overscroll-behavior: contain` pada `.sheet` dan `.overlay` |
| `.input:focus { outline: none }` | **diterima**: ada cincin `box-shadow` 3 px sebagai pengganti, dan `:focus-visible` global tetap berlaku |

## 8. Cara memeriksa

```bash
node tools/contrast.mjs     # 23 pasang warna, harus lulus semua
node tools/e2e.mjs          # tangkapan layar 1440 & 390, cek overflow + error console
```

Perubahan desain dianggap selesai hanya kalau: kontras lulus, tidak ada overflow di 390 px,
tidak ada error console, dan tangkapan layar desktop + HP terlihat terisi (tidak ada slot kosong).


## 9. Batas bawah tipografi (audit Impeccable, 19 Des 2026)

Audit Impeccable menemukan 77 masalah di empat halaman. Yang paling sering: teks
fungsional 10,2–10,9 px dan kontras 3,9:1. Aturannya sekarang eksplisit:

| Peran | Ukuran minimum | Token |
|---|---|---|
| Teks isi (paragraf, ringkasan berita) | 13 px | `--text-sm` (.8125rem) |
| Label mikro huruf besar (`th`, `.stat-label`, `.tag`, tag berita) | 12 px | .75rem |
| Angka pendek di grafik (`.flow .lbl`) | 12 px | .75rem |
| Teks pendukung (`.card-foot`, `.metric-note`, `.card-foot-note`) | 13 px | .8125rem |
| Judul halaman | serif, 32–43 px | `clamp(2rem, 1.4rem + 1.6vw, 2.7rem)` |

Tidak ada teks di bawah 11 px. Ukuran 11 px sendiri sudah dianggap batas, jadi
label memakai 12 px supaya tidak mepet.

### Kontras

`--text-faint` diperbaiki di kedua tema dan sekarang diuji pada 4,5:1 (bukan 3:1):

| Tema | Nilai | Kontras |
|---|---|---|
| terang | `#6b736b` di atas `#ffffff` | 4,9:1 |
| gelap | `#8b948a` di atas `#151c17` | 5,5:1 |

### Satu font untuk semuanya

Sebelumnya `:root { --display: var(--font-sans) }` membuat **100 %** teks Plus Jakarta
Sans — persis tanda "overused font". Dua langkah memperbaikinya:

1. **Judul kembali serif.** **Instrument Serif** untuk `h1` halaman, judul sheet/tour,
   dan judul bulan di Laporan. Angka tetap sans lewat `--num`, karena angka butuh
   rata kolom (`tabular-nums`).
2. **Font UI diganti** dari Plus Jakarta Sans ke **Instrument Sans** (ADR-018).
   Plus Jakarta adalah salah satu huruf paling sering dipakai generator UI, jadi
   namanya sendiri sudah menjadi sinyal "template" — berapa pun porsinya.
   Instrument Sans satu superfamili dengan serifnya, punya tabular figures
   ("1111" dan "8888" sama lebar), dan metriknya hampir identik (teks 13 px:
   212 px vs 213 px), sehingga layout tidak bergeser.

Sekarang halaman memakai dua keluarga: sans untuk UI/angka, serif untuk judul.

### Teks di atas warna merek

Monogram bank/e-wallet memakai warna institusi (mis. DANA `#118eea`, ShopeePay
`#ee4d2d`). Putih di atas warna-warna itu hanya 3,5:1. `src/lib/color.ts` menghitung
kontras lalu memilih putih atau hijau-gelap `#0b1a10` — mana yang lebih tinggi.
Hasil terukur: 4,6–6,5:1 untuk lima akun contoh.

### Kartu di dalam kartu

Dua sumber temuan "nested cards":

1. `.panel` (bingkai + radius 32 + bayangan) yang membungkus semua `.card`. Panel
   sekarang transparan: halaman duduk langsung di kanvas, rail tetap mengambang.
   Topbar memakai `color-mix` + `backdrop-filter`, bukan blok berbingkai.
2. `.insight` yang tampil sebagai kartu kecil di dalam kartu. Sekarang berupa baris:
   garis aksen 3 px di kiri, pemisah `border-top`, tanpa latar dan tanpa radius.

### Panjang baris

`ch` menipu untuk huruf kecil — 66ch ternyata ± 100 karakter. Semua blok teks panjang
memakai `em`: `.hint` dan judul/ringkasan berita 34–36em (± 70–78 karakter). Di
layar ≥ 1120 px daftar berita dibagi dua kolom supaya tidak ada baris 150 karakter.

## 10. Alat ukur

`tools/slop-check.mjs` mengukur DOM yang benar-benar dirender, bukan kode CSS:

- teks dengan `font-size` < 11 px (elemen dengan teks langsung)
- kontras warna teks terhadap latar efektif (menyusun `background-color` berlapis)
- kartu bersarang (surface berbingkai di dalam surface berbingkai)
- urutan heading yang melompat
- baris > 80 karakter
- porsi tiap keluarga font

```bash
node tools/slop-check.mjs --theme dark
node tools/slop-check.mjs --theme light
```

Targetnya **0 temuan** di beranda, laporan, berita, dan pengaturan untuk kedua tema.
Angka sebelum/sesudah: **160 → 0**. Setiap butir Impeccable (19 beranda, 16 laporan,
34 berita, 8 pengaturan) sudah ditangani di sumbernya; jalankan ulang Impeccable di
browser untuk memastikan dari sisi alat itu sendiri, karena skrip di repo ini memakai
aturan yang sama tetapi implementasinya sendiri.
