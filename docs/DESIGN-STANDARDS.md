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
| Teks paragraf di tengah | rata kiri, `max-width` 66ch |
| Emoji sebagai ikon | ikon SVG 1.5 px, monogram bank |
| Bayangan di setiap kartu | hanya garis 1 px |
| Kontras teks abu muda di atas putih | minimal 4.5:1, diuji skrip |
| Animasi di semua elemen | hanya opacity/transform, 120–340 ms |
| Label huruf besar di semua tempat | hanya label mikro (`.stat-label`) 11 px |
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
