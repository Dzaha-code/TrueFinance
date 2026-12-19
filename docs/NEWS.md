# Berita ekonomi (RSS lewat hub)

Halaman **Berita** menampilkan berita ekonomi & keuangan terkini supaya kamu tahu
konteks pasar tanpa keluar dari aplikasi.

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

| Sumber | Umpan | Status saat diuji (19 Des 2026) |
|---|---|---|
| CNBC Indonesia | `https://www.cnbcindonesia.com/market/rss` | 100 item |
| Kontan | `https://investasi.kontan.co.id/rss` | 25 item |
| Antara | `https://www.antaranews.com/rss/ekonomi.xml` | 20 item |
| Katadata | `https://katadata.co.id/rss` | 25 item |
| Tempo | `https://rss.tempo.co/bisnis` | 50 item |

Yang tidak dipakai: **Bisnis.com** (membalas 403 untuk pembaca non-browser) dan
**Bank Indonesia** (alamat `/rss/press-release` mengembalikan HTML, bukan RSS).
Kalau salah satu sumber berubah format, hub tetap jalan: sumber itu ditandai `off`
di chip filter dan sisanya tetap tampil.

## Cara pakai

1. `npm run hub` di komputer (kalau belum).
2. Buka **Berita** dari ikon koran di rail kiri (desktop) atau ikon di bar atas (HP).
3. Saring per media dengan chip di atas daftar, atau muat 25 berita berikutnya.

Kalau aplikasi dibuka dari hub (`http://<ip>:5277`), alamat hub terdeteksi otomatis.
Kalau dibuka dari `npm run preview:web` (port 5274), isi alamat hub sekali — disimpan
di `localStorage` kunci `truefinace.hub`. Kalau sinkronisasi sudah dipasangkan,
alamat hub diambil dari situ.

## Perilaku teknis

- `GET /api/news?limit=120&sumber=kontan&paksa=1` di hub.
- Cache di memori hub **5 menit**; `paksa=1` memaksa ambil ulang.
- Ambil paralel, tiap sumber dibatasi 9 detik; yang gagal tidak menggagalkan sisanya.
- Dedupe berdasarkan URL dan judul yang dinormalkan.
- Urut dari yang paling baru; item tanpa tanggal ditaruh paling akhir.
- Ringkasan dipotong 240 karakter dan dibersihkan dari HTML.
- Halaman memuat 25 item pertama, sisanya lewat tombol "Muat … berita lagi".

## Batasan

- Yang tampil hanya judul + ringkasan; membaca penuh membuka tab baru ke situs media
  (`rel="noopener noreferrer"`).
- Belum ada pengelompokan topik, pencarian, atau penanda "sudah dibaca".
- Belum ada indikator makro (BI rate, inflasi, kurs) — itu butuh sumber data lain;
  RSS berita tidak memberikannya secara terstruktur.
- **CSP Tauri:** `src-tauri/tauri.conf.json` masih `connect-src 'self' ipc: …`.
  Saat packaging, tambahkan alamat hub (mis. `http://192.168.1.10:5277`) ke
  `connect-src`, kalau tidak, aplikasi desktop terpaket tidak bisa memanggil hub.
  Build web yang sedang direview tidak terpengaruh CSP.

## Uji

```bash
node --experimental-strip-types tools/news-test.mjs   # endpoint + cache + filter
node --experimental-strip-types tools/news-e2e.mjs    # halaman di browser 1440 & 390
```
