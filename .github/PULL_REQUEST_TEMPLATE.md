## Ringkasan

<!-- Jelaskan apa yang diubah dan mengapa. Tautkan issue bila ada: "Closes #12" -->

## Jenis perubahan

- [ ] Perbaikan bug (`fix`)
- [ ] Fitur baru (`feat`)
- [ ] Dokumentasi (`docs`)
- [ ] Refaktor / penguatan (`refactor`, `perf`, `test`)
- [ ] Build, CI, atau packaging (`build`, `ci`, `chore`)

## Pemeriksaan

- [ ] `npm run typecheck` lulus
- [ ] `npm test` lulus (68 tes)
- [ ] `npm run build` lulus
- [ ] Bila menyentuh UI: dicek di terang & gelap, 1440 px dan 390 px, tanpa overflow/error konsol
- [ ] Bila menyentuh data/skema: migrasi maju ditambah + tes cadangan/merge diperbarui
- [ ] `CHANGELOG.md` bagian `[Unreleased]` diperbarui (bila perilaku berubah)
- [ ] Dokumen terkait diperbarui (termasuk `docs/memory/` bila arsitektur/status berubah)
- [ ] Tidak ada data pribadi, token hub, `.env`, keystore, atau berkas `server/data/` di diff

## Bukti

<!-- Tangkapan layar sebelum/sesudah untuk perubahan UI, atau ringkasan keluaran tes/perf. -->
