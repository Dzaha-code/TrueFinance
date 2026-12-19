// Entry point desktop. Logika aplikasi ada di `lib.rs` supaya bisa dipakai
// ulang oleh target mobile (Android memanggil `truefinace_lib::run()` via JNI).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    truefinace_lib::run();
}
