# Sinkronisasi antar perangkat (TrueFinace Hub)

TrueFinace tetap **local-first**: tidak ada akun cloud, tidak ada server orang lain.
Sinkronisasi dilakukan oleh **hub** yang berjalan di komputermu sendiri, di jaringan
rumah/kantor yang sama dengan HP.

```
HP (browser)  ──Wi-Fi──▶  Hub di komputer  ◀──Wi-Fi──  Laptop
                              │
                              └── server/data/db.json  (satu berkas, satu kebenaran)
```

## 1. Jalankan hub

```bash
npm run hub            # default port 5277
PORT=6000 npm run hub  # kalau 5277 sudah dipakai
```

Di aplikasi desktop, hub bisa dinyalakan tanpa terminal: **Pengaturan → Sinkronisasi →
Nyalakan hub** (perintah Rust `hub_start`). Aplikasi menjalankan hub, menunggu `/health`, lalu
menampilkan alamat LAN + kode pasangkan. Untuk APK Android, hub tetap berjalan di komputer.

Terminal akan menampilkan:

```
TrueFinace Hub 0.9.0
Data    : …/server/data/db.json
Lokal   : http://localhost:5277
Jaringan: http://192.168.1.10:5277   ← buka di HP
Belum ada perangkat. Kode pasangkan: 482 193  (berlaku 10 menit)
```

Kalau Windows menanyakan izin firewall, izinkan untuk **jaringan privat** saja.

## 2. Buka aplikasi di HP

Dua pilihan:

1. **Dari hub** — buka `http://192.168.1.10:5277` di browser HP. Hub sekaligus
   menyajikan hasil build aplikasi (`dist/`), jadi tidak perlu server lain.
2. **Dari preview Vite** — kalau kamu sedang `npm run preview:web`, buka
   `http://192.168.1.10:5274`. Dua-duanya bisa; isi alamat hub tetap `…:5277`.

## 3. Pasangkan perangkat

Di aplikasi: **Pengaturan → Sinkronisasi**.

- **Perangkat pertama**: klik **Cek hub** dulu (opsional), lalu isi alamat hub dan
  kode 6 angka dari terminal, lalu **Pasangkan perangkat**.
- **Perangkat berikutnya**: di perangkat yang sudah tersambung, klik
  **Kode perangkat baru** — kode muncul di kartu (berlaku 10 menit). Masukkan kode
  itu di perangkat baru.

Setelah tersambung, badge berubah menjadi **Tersambung** dan aplikasi menarik data
dari hub, menggabungkannya, lalu mengirim balik. Sinkronisasi berjalan otomatis:
setiap perubahan dikirim ~1 detik setelah kamu berhenti mengetik, dan data baru
ditarik tiap 8 detik / saat aplikasi kembali aktif.

## Apa yang ikut tersinkron

| Ikut tersinkron | Tidak ikut (milik tiap perangkat) |
|---|---|
| akun, kategori, transaksi, budget, transaksi berulang, target, kontribusi, aset, transaksi aset, valuasi, utang, pembayaran utang | tema, mode privasi, PIN/kunci, status onboarding, status panduan |
| bahasa, target menabung, dana darurat (bulan), periode evaluasi aset | |

Alasannya: tema terang di komputer dan gelap di HP itu wajar, sedangkan PIN
sebaiknya tidak berpindah tanpa kamu minta.

## Cara data digabung

- Penggabungan **per id**, bukan per dokumen: transaksi yang dibuat di HP tidak
  menghapus transaksi yang belum dilihat komputer.
- Kalau id sama muncul di dua perangkat, yang menang adalah `updatedAt` terbaru.
  Kalau stempelnya sama, dipilih yang JSON-nya lebih besar — hasilnya deterministik,
  jadi gabung(A,B) = gabung(B,A).
- Penghapusan transaksi dan pengarsipan akun bersifat *soft delete*, jadi
  penghapusan ikut tersinkron dan tidak “hidup lagi”.
- Batasan yang diketahui: budget, target, dan utang yang **dihapus permanen** di satu
  perangkat bisa muncul kembali kalau perangkat lain masih menyimpannya. Untuk
  sementara, hapus dari perangkat yang paling akhir menyinkron, atau setelah semua
  perangkat tarik data.

## Keamanan

- Tiap perangkat punya **token acak 24 byte**; hub hanya menyimpan hash SHA-256-nya.
- Kode pasangkan: 6 angka, sekali pakai, berlaku 10 menit, maksimal 6 percobaan per 5 menit per alamat IP.
- Kode pertama hanya bisa diminta dari komputer hub (loopback), jadi orang lain di
  Wi-Fi tidak bisa “memasangkan diri” lalu menebak kode.
- Lalu lintas data memakai **HTTP biasa** di jaringan lokal, tanpa TLS. Siapa pun yang
  memegang token perangkat bisa membaca data. Karena itu: pakai hanya di Wi-Fi yang
  kamu percaya, dan tekan **Putuskan** di perangkat yang hilang (lalu lepas juga di
  daftar perangkat).
- PIN aplikasi mengunci tampilan, **bukan** mengenkripsi `localStorage`. Untuk data
  yang benar-benar diam, pakai backup terenkripsi (PBKDF2 + AES-256-GCM).

## Kalau bermasalah

| Gejala | Periksa |
|---|---|
| “Tidak bisa menghubungi hub” | Hub menyala? Alamat + port benar? HP dan komputer di Wi-Fi yang sama? Firewall mengizinkan port? |
| “Kode salah atau kedaluwarsa” | Kode berlaku 10 menit dan sekali pakai. Minta kode baru. |
| Badge “Bermasalah” | Arahkan kursor ke pesan; biasanya token sudah dilepas di hub (pasangkan ulang). |
| Data tidak muncul di perangkat lain | Tunggu 8 detik, atau klik **Sinkron sekarang**. |

## Perintah uji

```bash
npm run test:sync     # uji hub: pasang, gabung, pengamanan token
npm run test:pair     # uji lewat antarmuka: isi form → tersambung
```

Rencana sinkronisasi lintas jaringan (belum diimplementasikan): [CLOUD-SYNC.md](CLOUD-SYNC.md).
