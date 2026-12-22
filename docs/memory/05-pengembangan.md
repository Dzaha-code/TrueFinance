# 05 — Menjalankan, membangun, menguji

## Prasyarat

| Alat | Versi yang terbukti dipakai | Catatan |
| --- | --- | --- |
| Node.js | 22.23.2 | **wajib ≥ 22.6** karena semua skrip memakai `--experimental-strip-types` |
| npm | 10.9.8 | |
| Rust | 1.99.0 | untuk shell Tauri |
| JDK | **17** (Temurin 17.0.21.1) | Gradle 8/AGP menolak Java 8; JRE sistem tidak cukup |
| Android SDK | platform 35/36/37, build-tools | `ANDROID_HOME` |
| Android NDK | 27.2.12479018 | `NDK_HOME` |
| WebView2 | terpasang di Windows | syarat menjalankan exe |

JDK 17 dipasang **portable** di `.toolchain/jdk-17.0.21.1+2/` (gitignored) dan hanya
dipakai per-proses build, bukan lewat `JAVA_HOME` global.

Target Rust yang dipakai: `x86_64-pc-windows-msvc`, `aarch64-pc-windows-msvc`,
`aarch64-linux-android`.

## Perintah sehari-hari

| Perintah | Arti |
| --- | --- |
| `npm run dev` | server Vite di port **5273** |
| `npm run preview:web` | pratinjau hasil build di **5274** |
| `npm run build` | `tsc --noEmit && vite build` → `dist/` |
| `npm run typecheck` | `tsc --noEmit` saja |
| `npm test` | 68 kasus uji di `tests/` |
| `npm run hub` | menyalakan hub di port **5277** |
| `npm run demo:page` | membuat `dist/index-demo.html` berisi data contoh |
| `npm run mcp` | server MCP (stdio) |
| `npm run app:check` | `cargo check` |
| `npm run app:build` | build web + `cargo build --release` |

Perintah `tauri` langsung memakai script `tauri` di `package.json` — Gradle Android
memanggil `npm run tauri`, jadi script itu **tidak boleh dihapus**.

## Build desktop

```powershell
npx tauri build --bundles nsis                  # Windows x64
npx tauri build --target aarch64-pc-windows-msvc --bundles nsis   # Windows ARM64
```

Hasil ada di `src-tauri/target/<target>/release/`:

- `truefinace.exe` (portable)
- `bundle/nsis/TrueFinace_0.9.0_x64-setup.exe` (atau `…arm64-setup.exe`)

Resource hub (`server/`, `src/`, `dist/`) hanya dibundel untuk Windows lewat
`src-tauri/tauri.windows.conf.json` — sengaja tidak masuk APK.

## Build Android

```powershell
$env:JAVA_HOME        = (Resolve-Path .toolchain\jdk-17.0.21.1+2).Path
$env:ANDROID_HOME     = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:NDK_HOME         = "$env:ANDROID_HOME\ndk\27.2.12479018"
$env:PATH             = "$env:JAVA_HOME\bin;$env:PATH"

npx tauri android build --debug --target aarch64   # APK debug
npx tauri android build --target aarch64           # APK + AAB rilis (bertanda tangan)
```

- APK: `src-tauri/gen/android/app/build/outputs/apk/universal/{debug,release}/`
- AAB: `src-tauri/gen/android/app/build/outputs/bundle/universalRelease/`
- `versionName`/`versionCode` di `src-tauri/gen/android/app/tauri.properties`
  (sekarang `0.9.0` / `9000`).
- Tanda tangan rilis membaca `src-tauri/gen/android/keystore.properties`
  (gitignored). Bila berkas itu tidak ada, APK tetap dibuat tetapi **tidak
  bertanda tangan**. Keystore: `truefinace-release.jks`, alias `truefinace`,
  RSA 4096, valid 10.000 hari.

Resep lengkap + catatan ukuran ada di [../ANDROID.md](../ANDROID.md).

## Menjalankan hub

```powershell
npm run hub                 # port 5277, menyajikan dist/ + API
$env:PORT = 6000; npm run hub   # port lain (hub membaca env PORT, bukan argumen --port)
```

Saat dijalankan, terminal menampilkan alamat LAN dan kode pasangkan pertama (bila
belum ada perangkat terdaftar). Data tersimpan di `server/data/` (gitignored).

Di aplikasi desktop, hub bisa dinyalakan tanpa terminal: **Pengaturan → Sinkronisasi →
Nyalakan hub** (perintah Rust `hub_start`).

## Environment variable

| Variabel | Dipakai di | Arti |
| --- | --- | --- |
| `PORT` | `server/hub.mjs` | port hub (default 5277) |
| `TRUEFINACE_DATA` | `server/store.mjs` | folder data hub; diisi otomatis oleh aplikasi desktop ke `%APPDATA%\id.truefinace.app\hub` |
| `TF_BASE` | `tools/e2e.mjs`, `slop-check.mjs`, `backup-e2e.mjs`, dll. | URL aplikasi yang diuji (mis. `http://localhost:5277`) |
| `HUB_CHECK_CWD` | `tools/desktop-hub-check.mjs` | memaksa folder kerja exe supaya teruji jalur resource, bukan folder proyek |

Tidak ada `.env` yang diwajibkan; `.env*` di-ignore git.

## Skrip verifikasi di `tools/`

CI (`.github/workflows/ci.yml`) menjalankan `typecheck`, `test`, `smoke`, dan `build` pada
setiap push/PR ke `main`. Skrip di `tools/` yang membutuhkan Chrome atau aplikasi berjalan
dijalankan manual. Yang paling sering dipakai:

| Skrip | Fungsi |
| --- | --- |
| `e2e.mjs` | 13 tangkapan layar + cek error konsol (`TF_BASE`) |
| `slop-check.mjs` | audit teks kecil, kontras, kartu bersarang, heading, font share |
| `backup-e2e.mjs` | 8 pemeriksaan cadangan/pemulihan di peramban |
| `back-button-check.mjs` | 6 pemeriksaan: back menutup sheet tanpa pindah halaman |
| `ui-fixes-check.mjs` | 11 pemeriksaan: tirai gelap, hub, layar kunci keyboard, jeda PIN |
| `mobile-shell-check.mjs` | 7 pemeriksaan tata letak 390×844 & 880×700 |
| `desktop-hub-check.mjs` | end-to-end tombol hub di exe hasil build (WebView2 remote debugging) |
| `news-test.mjs`, `news-facets.mjs`, `news-e2e.mjs`, `news-nohub.mjs` | RSS: parsing, filter, mode tanpa hub |
| `sync-test.mjs`, `pair-e2e.mjs` | protokol hub dan pemasangan perangkat |
| `mcp-test.mjs`, `mcp-demo.mjs` | server MCP |
| `smoke.ts`, `perf.ts` | asap build & pengukuran performa |
| `tour-test.mjs`, `tour-guard-test.mjs` | panduan 13 langkah |
| `contrast.mjs`, `motion-probe.mjs`, `dash-states.mjs`, `welcome-shots.mjs` | audit visual |
| `fetch-fonts.mjs`, `add-ext.mjs`, `make-icon.mjs`, `make-demo-page.ts` | utilitas aset |

Banyak skrip memerlukan Chrome di
`C:\Program Files\Google\Chrome\Application\chrome.exe` dan membuat profil sementara
`.chrome-*` (gitignored).

## Urutan verifikasi yang disarankan sebelum commit

```powershell
npm run typecheck
npm test
npm run smoke
npm run build
node tools/slop-check.mjs        # butuh server yang menyajikan dist/
```

Untuk perubahan sinkronisasi: `npm run test:sync` dan `npm run test:pair`. Untuk
perubahan cadangan: `npm run test:backup`. Untuk perubahan Android:
`node tools/mobile-shell-check.mjs` dan `node tools/back-button-check.mjs`.

## Catatan lingkungan

Sesi otomatis (agent) di mesin ini dibatasi sandbox: proses **selain Node** yang
menulis di luar folder kerja memerlukan izin eskalasi. Karena itu perintah
`gradle`/`cargo`/`git`/`keytool` dijalankan dengan eskalasi, sedangkan penulisan
berkas biasa memakai Node atau alat editor.
