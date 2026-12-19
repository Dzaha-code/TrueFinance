#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;

#[derive(Serialize)]
struct AppInfo {
    name: &'static str,
    version: &'static str,
    /// Aplikasi berjalan di shell natif (bukan hanya pratinjau web).
    native: bool,
}

/// Satu-satunya perintah native saat ini: informasi aplikasi.
/// Enkripsi database, backup, dan penjadwal akan ditambahkan di M7 lanjutan.
#[tauri::command]
fn app_info() -> AppInfo {
    AppInfo {
        name: "TrueFinace",
        version: env!("CARGO_PKG_VERSION"),
        native: true,
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_info])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan TrueFinace");
}
