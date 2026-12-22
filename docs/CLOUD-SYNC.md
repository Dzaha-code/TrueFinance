# Rencana: Sinkronisasi Lintas Jaringan via Akun (Supabase)

> **Status: Rencana — belum diimplementasikan.** Tidak ada kode cloud-sync di repositori ini.
> Sinkronisasi yang tersedia saat ini hanya hub LAN ([SYNC.md](SYNC.md)).

Dokumen ini mencatat keputusan dan SQL yang siap dipakai supaya arahnya jelas. Kode akan ditulis
setelah project Supabase dan kuncinya tersedia, supaya bisa diuji sungguhan, bukan hanya diketik.

## Kenapa bukan hub saja

Hub yang ada sekarang benar secara prinsip local-first, tetapi butuh tiga hal yang bikin repot:
komputer menyala, satu Wi-Fi, dan satu kode saat memasangkan perangkat. Pemilik membandingkannya
dengan `flexstudy-dashboard` yang memakai **akun Supabase**: masuk sekali dengan email + kode
6 angka, lalu HP dan laptop sinkron sendiri dari jaringan mana pun.

Kesimpulan: **dua jalur, satu mesin gabung**.

| Jalur | Kapan dipakai | Syarat |
|---|---|---|
| Hub LAN | tanpa akun, satu jaringan, offline-friendly | `npm run hub` menyala |
| Akun Supabase | antarjaringan, tanpa komputer menyala | project Supabase + kunci publishable |

Keduanya memakai `mergeDb` yang sama (`src/domain/merge.ts`), jadi aturan konfliknya identik:
per `id`, `updatedAt` terbaru menang, tie-break deterministik, soft delete ikut.

## Bentuk data

Satu baris per pengguna — bukan satu baris per transaksi. Alasannya: penggabungan sudah
deterministik di klien, jadi server cukup menyimpan dokumen terakhir. Ini juga membuat
kuota Supabase gratis jauh lebih longgar.

```sql
-- supabase/migrations/0001_truefinace_sync.sql
create table if not exists public.tf_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  db         jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.tf_state enable row level security;

create policy "pengguna hanya melihat barisnya sendiri"
  on public.tf_state for select
  using (auth.uid() = user_id);

create policy "pengguna hanya menulis barisnya sendiri"
  on public.tf_state for insert
  with check (auth.uid() = user_id);

create policy "pengguna hanya mengubah barisnya sendiri"
  on public.tf_state for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

Catatan: project Supabase baru tidak lagi memberi izin tabel ke role API secara otomatis.
Tambahkan `grant select, insert, update on public.tf_state to authenticated;` di migrasi
berikutnya, kalau tidak, login berhasil tetapi setiap sinkron gagal `permission denied`.

## Alur

```
Masuk: email → Supabase kirim kode 6 angka → verifyOtp → sesi (access+refresh token)
Sinkron tiap 12 detik / saat fokus / setelah berubah:
  1. GET  tf_state?select=db,updated_at      → dokumen server
  2. mergeDb(lokal, server)
  3. kalau hasil != server → PATCH/POST tf_state   (upsert, updated_at = now())
  4. kalau hasil != lokal  → applyRemote(hasil)
```

Tidak ada realtime di tahap pertama (polling 12 detik cukup, dan lebih mudah diuji).
Realtime bisa ditambahkan belakangan lewat `supabase.channel()` tanpa mengubah mesin gabung.

## Yang perlu disiapkan pemilik

1. Project Supabase (boleh yang sama dengan FlexStudy, tabelnya terpisah).
2. `supabase link` + `supabase db push` untuk migrasi di atas.
3. Variabel build:
   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_...
   ```
   Tanpa dua variabel itu, kartu "Akun & sinkronisasi" menampilkan "belum diaktifkan" dan
   tidak ada permintaan jaringan sama sekali.
4. Email OTP: Supabase memakai pengirim bawaannya dengan batas kirim rendah. Untuk pemakaian
   nyata, SMTP sendiri (seperti di FlexStudy) lebih aman.

## Yang akan diubah di kode

| Berkas | Perubahan |
|---|---|
| `src/data/sync.ts` | pecah menjadi `transport/hub.ts` dan `transport/cloud.ts`, antarmuka sama: `pull()`, `push(db)` |
| `src/data/syncEngine.tsx` | pilih transport dari konfigurasi; sisa alurnya tidak berubah |
| `src/components/SyncCard.tsx` | tambah tab "Akun" (email → kode) di samping "Hub lokal" |
| `supabase/migrations/0001_truefinace_sync.sql` | tabel + RLS + grant |
| `tools/cloud-sync-test.mjs` | uji dua perangkat terhadap mock GoTrue/PostgREST lokal |

## Risiko yang harus dijawab sebelum rilis

- **Data pribadi di server.** Berbeda dari hub, dokumen kini ada di server pihak ketiga.
  Harus ada kalimat jelas di UI, dan opsi menghapus data server (`.delete()`).
- **Enkripsi.** Idealnya `db` disimpan sebagai ciphertext dengan kunci dari passphrase pengguna.
  Tahap pertama bisa tanpa enkripsi asal dinyatakan terang-terangan.
- **Konflik jam.** `updated_at` dari server dipakai sebagai penanda, bukan sebagai penentu versi;
  penentu tetap `updatedAt` per baris di dalam dokumen.
