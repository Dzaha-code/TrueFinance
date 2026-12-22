# Berita ekonomi (RSS lewat hub)

Halaman **Berita** menampilkan berita ekonomi & keuangan terkini supaya kamu tahu
konteks pasar tanpa keluar dari aplikasi. Status: aktif sejak 0.7.x; 12 sumber RSS.

## Kenapa lewat RSS, bukan API berbayar

- **Tanpa kunci API.** Tidak ada rahasia yang harus disimpan di HP atau di repo.
- **Tanpa layanan perantara.** Hub mengambil langsung dari situs medianya.
- **Tetap local-first.** Yang menghubungi internet hanya hub di komputermu; HP cukup
  bicara ke hub di Wi-Fi. Tidak ada data pribadimu yang ikut terkirim — permintaan
  berita tidak membawa isi dompet, transaksi, atau identitas.

Kalau nanti kamu ingin penyedia berbayar (NewsAPI, GNews, NewsData.io), tempatnya
sudah jelas: tambahkan satu fungsi di `server/news.mjs` dan simpan kuncinya sebagai
environment variable hub — jangan di aplikasi.

## Sumber yang dipakai

Dua sumbu saringan: **cakupan** (lokal / internasional) dan **bahasa** (Indonesia / English).
Setiap sumber punya keduanya di `server/news.mjs`.

| Sumber | Bahasa | Cakupan | Umpan | Item saat diuji (19 Des 2026) |
|---|---|---|---|---|
| CNBC Indonesia | id | lokal | `https://www.cnbcindonesia.com/market/rss` | 80 |
| Kontan | id | lokal | `https://investasi.kontan.co.id/rss` | 25 |
| Antara | id | lokal | `https://www.antaranews.com/rss/ekonomi.xml` | 20 |
| Katadata | id | lokal | `https://katadata.co.id/rss` | 25 |
| Tempo | id | lokal | `https://rss.tempo.co/bisnis` | 50 |
| Antara Dunia | id | internasional | `https://www.antaranews.com/rss/dunia.xml` | 20 |
| Kontan Global | id | internasional | `https://internasional.kontan.co.id/rss` | 25 |
| BBC Business | en | internasional | `https://feeds.bbci.co.uk/news/business/rss.xml` | 49 |
| The Guardian | en | internasional | `https://www.theguardian.com/uk/business/rss` | 40 |
| CNBC World | en | internasional | `https://www.cnbc.com/id/100003114/device/rss/rss.html` | 30 |
| NYT Business | en | internasional | `https://rss.nytimes.com/services/xml/rss/nyt/Business.xml` | 49 |
| MarketWatch | en | internasional | `https://feeds.content.dowjones.io/public/rss/mw_topstories` | 10 |

### Kombinasi yang kosong: English + Lokal

Tidak ada satu pun media Indonesia berbahasa Inggris yang masih menyediakan RSS.
Yang dicoba dan gagal pada 19 Des 2026:

| Sumber | Jawaban |
|---|---|
| The Jakarta Post (`/rss`, `/feed`, `/business/rss`) | 404 |
| Jakarta Globe (`/feed`, `/news/feed`) | 410 |
| Antara English (`/rss`, `/feed`) | 200 tetapi HTML, bukan umpan |
| Indonesia Business Post | 404 |
| IDN Financials | 403 |
| Indonesia Expat | 200, tetapi isinya gaya hidup — tidak dipakai |

Halaman Berita menampilkan penjelasan itu apa adanya, bukan daftar kosong, dan
menawarkan dua tombol: pindah ke Bahasa Indonesia, atau lihat cakupan Internasional.
Kalau nanti ada sumber baru, cukup tambahkan satu baris di `SOURCES` dengan
`scope: 'lokal', lang: 'en'`.

Yang juga tidak dipakai: **Bisnis.com** (403 untuk pembaca non-browser),
**Bank Indonesia** (`/rss/press-release` mengembalikan HTML), **Tempo Dunia** dan
**Tempo English** (403). Kalau salah satu sumber berubah format, hub tetap jalan:
sumber itu ditandai `off` di chip dan sisanya tetap tampil.

## Cara pakai

1. `npm run hub` di komputer (kalau belum).
2. Buka **Berita** dari ikon koran di rail kiri (desktop) atau ikon di bar atas (HP).
3. Pilih **Cakupan** (Semua / Lokal / Internasional) dan **Bahasa** (Semua / Indonesia / English).
4. Saring per media dengan chip sumber — chip ikut menyempit mengikuti dua saringan di atas.
5. Muat 25 berita berikutnya kalau daftar masih panjang.

Kalau aplikasi dibuka dari hub (`http://<ip>:5277`), alamat hub terdeteksi otomatis.
Kalau dibuka dari `npm run preview:web` (port 5274), isi alamat hub sekali — disimpan
di `localStorage` kunci `truefinace.hub`. Kalau sinkronisasi sudah dipasangkan,
alamat hub diambil dari situ.

## Perilaku teknis

- `GET /api/news?limit=400&sumber=kontan&paksa=1` di hub. Halaman meminta 400 item
  (batas atas `MAX_ITEMS`) supaya setiap bahasa masih punya isi setelah disaring.
- Cache di memori hub **5 menit**; `paksa=1` memaksa ambil ulang.
- Ambil paralel, tiap sumber dibatasi 9 detik; yang gagal tidak menggagalkan sisanya.
- Dedupe berdasarkan URL dan judul yang dinormalkan.
- Urut dari yang paling baru; item tanpa tanggal ditaruh paling akhir.
- Ringkasan dipotong 240 karakter dan dibersihkan dari HTML.
- Halaman memuat 25 item pertama, sisanya lewat tombol "Muat … berita lagi".
- Item membawa `scope` dan `lang` dari sumbernya, jadi saringan bekerja tanpa
  permintaan tambahan ke hub. Atribut `lang` pada tiap artikel diisi `id`/`en`
  supaya pembaca layar memakai pelafalan yang benar.

## Batasan

- Yang tampil hanya judul + ringkasan; membaca penuh membuka tab baru ke situs media
  (`rel="noopener noreferrer"`).
- Belum ada pengelompokan topik, pencarian, atau penanda "sudah dibaca".
- Belum ada indikator makro (BI rate, inflasi, kurs) — itu butuh sumber data lain;
  RSS berita tidak memberikannya secara terstruktur.
- **CSP Tauri:** `src-tauri/tauri.conf.json` memakai
  `connect-src 'self' ipc: http://ipc.localhost http: https:` sehingga aplikasi desktop
  terpaket bisa memanggil hub LAN dan mengambil RSS berita. Bila ingin lebih ketat,
  batasi daftar itu ke alamat hub tertentu.

## Uji

```bash
npm run test:news                                # endpoint + cache + filter
node --experimental-strip-types tools/news-e2e.mjs   # halaman di browser 1440 & 390
node tools/news-facets.mjs                           # saringan cakupan/bahasa + urutan heading
```
