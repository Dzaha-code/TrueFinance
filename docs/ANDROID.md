# Build Android & Windows

Catatan praktis untuk menghasilkan artefak TrueFinace. Semua angka di sini berasal
dari build yang benar-benar dijalankan di mesin pengembangan (19 Des 2026).

## Yang dibutuhkan

| Alat | Versi terpakai | Catatan |
| --- | --- | --- |
| Node.js | 22.6+ (diuji 24.x) | dipakai Vite, CLI Tauri, dan `--experimental-strip-types` |
| Rust | 1.99.0 | target `aarch64-linux-android` wajib terpasang |
| JDK | **17** (Temurin 17.0.21.1) | Gradle 8/AGP 8 menolak Java 8; JRE sistem tidak cukup |
| Android SDK | platform 35/36, build-tools, platform-tools | `ANDROID_HOME` |
| NDK | 27.2.12479018 | `NDK_HOME` |
| WebView2 | 159.x | hanya untuk build/run Windows |

JDK 17 di mesin ini dipasang **portable** di `.toolchain/jdk-17.0.21.1+2/`
(folder gitignored) supaya Java sistem tidak berubah. Tidak ada `JAVA_HOME`
global; setiap build menyetelnya sendiri.

## Windows

Jalankan dari akar repositori (folder yang berisi `package.json`):

```powershell
npx tauri build --no-bundle      # menghasilkan exe saja
npx tauri build --bundles nsis   # menambah installer .exe
```

Hasil (x64):

- `src-tauri/target/release/truefinace.exe` — **5,93 MB**, profil release
  (`opt-level = "s"`, LTO, `strip`).
- `src-tauri/target/release/bundle/nsis/TrueFinace_0.9.0_x64-setup.exe` — **1,93 MiB**.
  Installer membawa `server/`, `src/`, dan `dist/` sebagai resource supaya tombol
  "Nyalakan hub" bekerja tanpa folder proyek.

Windows ARM64 (laptop Snapdragon) memakai perintah yang sama dengan target berbeda:

```powershell
npx tauri build --target aarch64-pc-windows-msvc
```

- `target/aarch64-pc-windows-msvc/release/truefinace.exe` — **5,20 MB**
- `bundle/nsis/TrueFinace_0.9.0_arm64-setup.exe` — **1,78 MiB**

Butuh komponen Visual Studio `VC.Tools.ARM64` dan target Rust
`aarch64-pc-windows-msvc` (keduanya sudah terpasang di mesin ini).

## Android

```powershell
# dari akar repositori
$env:JAVA_HOME      = (Resolve-Path .toolchain\jdk-17.0.21.1+2).Path
$env:ANDROID_HOME    = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:NDK_HOME        = "$env:ANDROID_HOME\ndk\27.2.12479018"
$env:PATH            = "$env:JAVA_HOME\bin;$env:PATH"

npx tauri android build --debug --target aarch64   # APK debug
npx tauri android build --target aarch64           # APK release bertanda tangan
```

Hasil:

- `src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk`
  — 118,3 MB (debug menyertakan simbol; `.so` 111 MB; ukuran debug bisa berubah-ubah)
- `src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release.apk`
  — **6,60 MB**, tertanda tangan V2 (RSA 4096), sertifikat `CN=TrueFinace`
  (SHA-256 `a10a612cd2fac14aa09318234070f0f06e14c1e2afa6a294e7cdfd906b936e27`)
- AAB untuk Play Store: `src-tauri/gen/android/app/build/outputs/bundle/universalRelease/`
  — **4,27 MB**

`--target aarch64` cukup untuk semua ponsel Android modern. Menghilangkan flag itu
akan membangun empat arsitektur sekaligus (lebih lama, APK universal lebih besar).

### Tanda tangan rilis

- Keystore: `src-tauri/gen/android/truefinace-release.jks` (RSA 4096, SHA384, valid
  10.000 hari, alias `truefinace`).
- Sandi dan alias ada di `src-tauri/gen/android/keystore.properties`.
- Keduanya **gitignored**. Cadangkan file ini: kehilangan keystore berarti tidak bisa
  memperbarui aplikasi yang sudah terpasang (harus uninstall dulu).
- `app/build.gradle.kts` memuat `signingConfigs.release` dari file itu bila ada;
  kalau tidak ada, build tetap jalan tetapi APK-nya tidak bertanda tangan.

### Nomor versi

`src-tauri/gen/android/app/tauri.properties` (dibuat otomatis oleh CLI):
`versionName=0.9.0`, `versionCode=9000`. Naikkan `versionCode` setiap rilis.

## Tombol back Android

Tauri 2.13.1 sudah menangani back lewat `OnBackPressedCallback` di `AppPlugin.kt`:

- webview bisa mundur → `goBack()` (riwayat hash berubah, rute ikut berubah);
- tidak bisa mundur → sistem menangani (aplikasi keluar, animasi predictive back);
- bila aplikasi mendaftarkan listener `back-button`, event itu yang dipicu.

Sheet/dialog ditangani di lapisan web (`src/components/ui.tsx`): saat `Sheet`
terbuka, satu entri riwayat didorong, dan `popstate` menutup sheet. Jadi back
menutup sheet lebih dulu, baru memundurkan halaman.

## Batasan yang masih ada

- **Penyimpanan masih `localStorage`.** Di Android, data WebView bisa dibersihkan
  sistem saat penyimpanan menipis. Selama migrasi ke app-data (SQLite/berkas JSON)
  belum selesai, ekspor backup berkala adalah satu-satunya jaring pengaman.
- Debug APK berisi simbol sehingga besar; jangan dipakai untuk mengukur performa rilis.
- Tombol **Nyalakan hub** hanya bekerja di aplikasi desktop. Di Android, hub tetap harus
  berjalan di komputer (HP tidak bisa menjadi hub); tombolnya berubah menjadi
  "Salin perintah hub".
- Resource hub (`server/`, `src/`, `dist/`) hanya dipaketkan untuk Windows lewat
  `src-tauri/tauri.windows.conf.json`. Sebelumnya resource itu ikut masuk ke APK
  (menambah ~350 kB berisi kode sumber) karena ada di `tauri.conf.json` global.
- Build Android memerlukan jaringan saat pertama kali (Gradle + AGP + crate) karena
  Gradle mengunduh dependensi.
