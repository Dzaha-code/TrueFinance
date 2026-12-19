use serde::Serialize;

#[derive(Serialize)]
struct AppInfo {
    name: &'static str,
    version: &'static str,
    /// Aplikasi berjalan di shell natif (bukan hanya pratinjau web).
    native: bool,
}

/// Satu-satunya perintah native saat ini: informasi aplikasi.
#[tauri::command]
fn app_info() -> AppInfo {
    AppInfo {
        name: "TrueFinace",
        version: env!("CARGO_PKG_VERSION"),
        native: true,
    }
}

/// Titik masuk bersama untuk desktop dan mobile.
/// `mobile_entry_point` wajib agar Android/iOS bisa memanggil `run` dari JNI.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_info])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan TrueFinace");
}
