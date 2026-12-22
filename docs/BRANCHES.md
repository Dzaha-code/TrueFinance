# Model Branch

Repo memakai model **trunk-based** yang sederhana dan cocok untuk pengembangan dengan bantuan agen:

```
main ────●──────●──────●──────●──────▶  selalu bisa dirilis; tiap rilis diberi tag v0.x.y
          \            /
           ●──●──●────●   feat/…, fix/…, docs/…, chore/… (berumur pendek, digabung lewat PR)
```

## Branch yang ada

| Branch | Peran |
|---|---|
| `main` | Satu-satunya branch jangka panjang. Selalu lulus `typecheck`, `test`, dan `build` (CI). Rilis ditandai tag `v0.x.y`; tag terbaru `v0.9.0`. |
| `feat/<topik>` | Fitur baru, dibuat dari `main` dan dihapus setelah digabung. |
| `fix/<topik>` | Perbaikan bug. |
| `docs/<topik>` | Perubahan dokumentasi saja. |
| `chore/<topik>` | Build, CI, dependensi, atau perawatan repo. |

> **Catatan (22 Des 2026):** branch placeholder lama (`develop`, `feature/m7-sqlite`,
> `feature/cloud-relay`, `feature/news-indicators`, `feature/import-rekening`,
> `feature/packaging`) sudah dihapus. Semuanya belum pernah berisi commit di luar `main`; lingkup
> kerjanya kini dicatat di [ROADMAP.md](ROADMAP.md) dan [BACKLOG.md](BACKLOG.md). Buat branch baru
> saat pekerjaan benar-benar dimulai.

## Alur kerja

1. Buat branch dari `main` dengan nama yang menjelaskan maksudnya.
2. Kerjakan satu tujuan per branch.
3. Jalankan `npm run typecheck && npm test && npm run build`.
4. Buka pull request ke `main` dengan template PR; tunggu CI hijau.
5. Gabungkan, hapus branch, dan perbarui `CHANGELOG.md`.

## Aturan singkat

1. Satu branch = satu tujuan. Jangan campur migrasi database dengan perubahan desain.
2. `npm run typecheck && npm test && npm run build` wajib lulus sebelum push (CI menjalankan hal yang sama).
3. Nomor versi di `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`,
   `src-tauri/gen/android/app/tauri.properties`, `server/hub.mjs`, dan `tools/mcp-server.mjs`
   dinaikkan bersamaan saat rilis, disertai entri `CHANGELOG.md`.
4. Perubahan yang mengubah perilaku data (skema, migrasi, sinkronisasi) wajib menambah tes.
5. `CHANGELOG.md` diperbarui jujur: sebutkan yang **belum** diverifikasi.
6. Riwayat rilis ditandai tag `v0.x.y` di `main` (lihat [MAINTENANCE.md](MAINTENANCE.md)).

## Lisensi

Lihat [LICENSE](../LICENSE): hak cipta perorangan, **all rights reserved**. Perubahan lisensi
merupakan keputusan pemilik dan dicatat sebagai commit tersendiri di `main`.
