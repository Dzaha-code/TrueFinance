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

/// Lokasi berkas hub yang ditemukan, beserta folder akar yang dipakai sebagai cwd.
struct HubEntry {
    script: PathBuf,
    root: PathBuf,
    /// true kalau dijalankan dari folder hasil pemasangan (bukan folder proyek)
    packaged: bool,
}

/// Tauri memberi path `\\?\C:\...` (verbatim). Node tidak bisa memakainya sebagai
/// argumen skrip — `path.resolve` menafsirkannya sebagai UNC lalu gagal `lstat 'C:'`.
/// Jadi awalan itu dibuang sebelum diteruskan ke proses.
fn plain_path(path: PathBuf) -> PathBuf {
    let text = path.to_string_lossy().to_string();
    match text.strip_prefix(r"\\?\") {
        Some(rest) => PathBuf::from(rest),
        None => path,
    }
}

/// Semua lokasi yang dicoba, berurutan: folder resources dulu (aplikasi terpasang).
fn hub_candidates(app: &tauri::AppHandle) -> Vec<(PathBuf, bool)> {
    let mut candidates: Vec<(PathBuf, bool)> = Vec::new();
    if let Ok(res) = app.path().resource_dir() {
        candidates.push((res.join("server").join("hub.mjs"), true));
    }
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push((cwd.join("server").join("hub.mjs"), false));
        candidates.push((cwd.join("..").join("server").join("hub.mjs"), false));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push((dir.join("server").join("hub.mjs"), true));
            candidates.push((dir.join("..").join("server").join("hub.mjs"), true));
        }
    }
    candidates
}

/// Cari `server/hub.mjs` yang benar-benar ada.
fn hub_entry(app: &tauri::AppHandle) -> Option<HubEntry> {
    hub_candidates(app)
        .into_iter()
        .find(|(p, _)| p.exists())
        .and_then(|(script, packaged)| {
            let root = plain_path(script.parent()?.parent()?.to_path_buf());
            Some(HubEntry { script: plain_path(script), root, packaged })
        })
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

        let entry = match hub_entry(&app) {
            Some(entry) => entry,
            None => {
                let tried: Vec<String> = hub_candidates(&app)
                    .iter()
                    .map(|(p, _)| p.display().to_string())
                    .collect();
                return Err(format!(
                    "Berkas hub tidak ditemukan. Lokasi yang dicoba:\n{}",
                    tried.join("\n")
                ));
            }
        };

        // Data hub: folder proyek saat dev, folder data aplikasi saat terpasang
        // (folder program bisa terhapus saat pembaruan).
        let data_dir = if entry.packaged {
            app.path()
                .app_data_dir()
                .map(|d| d.join("hub"))
                .unwrap_or_else(|_| entry.root.join("server").join("data"))
        } else {
            entry.root.join("server").join("data")
        };
        let _ = std::fs::create_dir_all(&data_dir);
        let log_path = data_dir.join("hub.log");

        let mut command = Command::new("node");
        command
            .arg("--experimental-strip-types")
            .arg(&entry.script)
            .current_dir(&entry.root)
            .env("TRUEFINACE_DATA", &data_dir)
            .stdin(Stdio::null());

        // keluaran hub disimpan supaya kegagalan bisa dijelaskan, bukan disembunyikan
        match std::fs::OpenOptions::new().create(true).append(true).open(&log_path) {
            Ok(mut file) => {
                let _ = writeln!(
                    file,
                    "\n[hub] cwd={:?} script={:?} data={:?}",
                    entry.root, entry.script, data_dir
                );
                if let Ok(clone) = file.try_clone() {
                    command.stdout(Stdio::from(clone));
                }
                command.stderr(Stdio::from(file));
            }
            Err(_) => {
                command.stdout(Stdio::null());
                command.stderr(Stdio::null());
            }
        }

        #[cfg(windows)]
        command.creation_flags(CREATE_NO_WINDOW);

        command.spawn().map_err(|e| {
            format!("Node.js tidak bisa dijalankan ({e}). Hub butuh Node.js 22 atau lebih baru.")
        })?;

        let deadline = Instant::now() + Duration::from_secs(15);
        while Instant::now() < deadline {
            if hub_alive() {
                let (code, expires, note) = request_pair_code();
                return Ok(status_from(true, code, expires, note));
            }
            std::thread::sleep(Duration::from_millis(300));
        }

        let tail = std::fs::read_to_string(&log_path)
            .map(|text| {
                let start = text.len().saturating_sub(600);
                text[start..].trim().to_string()
            })
            .unwrap_or_default();
        if tail.is_empty() {
            Err("Hub belum menjawab dalam 15 detik dan tidak menulis pesan apa pun.".into())
        } else {
            Err(format!("Hub belum menjawab dalam 15 detik. Catatan terakhir dari hub:\n{tail}"))
        }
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
