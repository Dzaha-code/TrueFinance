use serde::Serialize;
use serde_json::Value;
use std::io::{Read, Write};
use std::net::{TcpStream, UdpSocket};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};
use tauri::Manager;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

const HUB_PORT: u16 = 5277;
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Serialize)]
struct AppInfo {
    name: &'static str,
    version: &'static str,
    /// Aplikasi berjalan di shell natif (bukan hanya pratinjau web).
    native: bool,
}

/// Hasil percobaan menyalakan hub sinkronisasi.
#[derive(Serialize)]
struct HubStatus {
    running: bool,
    port: u16,
    url: String,
    /// Alamat yang bisa dibuka dari HP di Wi-Fi yang sama.
    lan: Option<String>,
    /// Kode pasangkan 6 angka, kalau hub baru saja membuatnya.
    code: Option<String>,
    expires_at: Option<String>,
    /// Penjelasan tambahan yang ditampilkan apa adanya ke pengguna.
    note: Option<String>,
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

/// Permintaan HTTP sederhana ke hub lokal (tanpa TLS, hanya localhost).
fn hub_http(method: &str, path: &str, body: Option<&str>) -> Result<(u16, String), String> {
    let mut stream =
        TcpStream::connect(("127.0.0.1", HUB_PORT)).map_err(|e| format!("hub tidak menjawab: {e}"))?;
    let timeout = Some(Duration::from_secs(6));
    let _ = stream.set_read_timeout(timeout);
    let _ = stream.set_write_timeout(timeout);

    let payload = body.unwrap_or("");
    let request = format!(
        "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1:{HUB_PORT}\r\nAccept: application/json\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{payload}",
        payload.len()
    );
    stream
        .write_all(request.as_bytes())
        .map_err(|e| format!("gagal mengirim permintaan: {e}"))?;

    let mut raw = Vec::new();
    stream
        .read_to_end(&mut raw)
        .map_err(|e| format!("gagal membaca jawaban: {e}"))?;
    let text = String::from_utf8_lossy(&raw).into_owned();
    let status = text
        .split_whitespace()
        .nth(1)
        .and_then(|s| s.parse::<u16>().ok())
        .unwrap_or(0);
    let body = text
        .split("\r\n\r\n")
        .nth(1)
        .unwrap_or("")
        .trim()
        .to_string();
    Ok((status, body))
}

fn hub_alive() -> bool {
    matches!(hub_http("GET", "/health", None), Ok((200, _)))
}

/// Alamat IP LAN utama. Trik UDP connect: tidak mengirim paket, hanya memilih rute.
fn lan_address() -> Option<String> {
    let socket = UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("8.8.8.8:80").ok()?;
    let ip = socket.local_addr().ok()?.ip();
    if ip.is_loopback() {
        None
    } else {
        Some(ip.to_string())
    }
}

/// Cari `server/hub.mjs` di beberapa kemungkinan lokasi.
fn hub_entry(app: &tauri::AppHandle) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.join("server").join("hub.mjs"));
        candidates.push(cwd.join("..").join("server").join("hub.mjs"));
    }
    if let Ok(res) = app.path().resource_dir() {
        candidates.push(res.join("server").join("hub.mjs"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("server").join("hub.mjs"));
            candidates.push(dir.join("..").join("server").join("hub.mjs"));
            candidates.push(dir.join("..").join("..").join("..").join("server").join("hub.mjs"));
        }
    }
    candidates.into_iter().find(|p| p.exists())
}

fn status_from(running: bool, code: Option<String>, expires: Option<String>, note: Option<String>) -> HubStatus {
    let lan = lan_address();
    HubStatus {
        running,
        port: HUB_PORT,
        url: format!("http://localhost:{HUB_PORT}"),
        lan: lan.map(|ip| format!("http://{ip}:{HUB_PORT}")),
        code,
        expires_at: expires,
        note,
    }
}

/// Minta kode pasangkan baru. Hanya berhasil bila permintaan datang dari komputer ini.
fn request_pair_code() -> (Option<String>, Option<String>, Option<String>) {
    match hub_http("POST", "/api/pair/start", Some("{}")) {
        Ok((200, body)) => {
            let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
            let code = parsed.get("code").and_then(|v| v.as_str()).map(str::to_string);
            let expires = parsed
                .get("expiresAt")
                .and_then(|v| v.as_str())
                .map(str::to_string);
            (code, expires, None)
        }
        Ok((401, body)) => {
            let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
            let message = parsed
                .get("error")
                .and_then(|v| v.as_str())
                .unwrap_or("Hub sudah dipasangkan dengan perangkat lain.");
            (None, None, Some(message.to_string()))
        }
        Ok((status, _)) => (None, None, Some(format!("Hub menolak permintaan kode (HTTP {status})."))),
        Err(err) => (None, None, Some(err)),
    }
}

#[tauri::command]
fn hub_status() -> HubStatus {
    if hub_alive() {
        status_from(true, None, None, None)
    } else {
        status_from(false, None, None, Some("Hub belum menyala.".into()))
    }
}

/// Nyalakan hub di latar belakang, lalu kembalikan alamat + kode pasangkan.
#[tauri::command]
async fn hub_start(app: tauri::AppHandle) -> Result<HubStatus, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if hub_alive() {
            let (code, expires, note) = request_pair_code();
            return Ok(status_from(true, code, expires, note));
        }

        let entry = hub_entry(&app).ok_or_else(|| {
            "Berkas server/hub.mjs tidak ditemukan di dekat aplikasi. Jalankan `npm run hub` dari folder proyek."
                .to_string()
        })?;
        let root = entry
            .parent()
            .and_then(|p| p.parent())
            .map(|p| p.to_path_buf())
            .ok_or_else(|| "Folder proyek tidak dikenali.".to_string())?;

        let mut command = Command::new("node");
        command
            .arg("--experimental-strip-types")
            .arg(&entry)
            .current_dir(&root)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        #[cfg(windows)]
        command.creation_flags(CREATE_NO_WINDOW);

        command.spawn().map_err(|e| {
            format!("Node.js tidak bisa dijalankan ({e}). Pastikan Node.js terpasang, atau jalankan `npm run hub` manual.")
        })?;

        let deadline = Instant::now() + Duration::from_secs(15);
        while Instant::now() < deadline {
            if hub_alive() {
                let (code, expires, note) = request_pair_code();
                return Ok(status_from(true, code, expires, note));
            }
            std::thread::sleep(Duration::from_millis(300));
        }

        Err("Hub belum menjawab dalam 15 detik. Coba jalankan `npm run hub` manual untuk melihat pesannya.".into())
    })
    .await
    .map_err(|e| format!("gagal menjalankan tugas: {e}"))?
}

/// Titik masuk bersama untuk desktop dan mobile.
/// `mobile_entry_point` wajib agar Android/iOS bisa memanggil `run` dari JNI.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_info, hub_status, hub_start])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan TrueFinace");
}
