/// One entry point for desktop (main.rs) and mobile (the Android and iOS shells call this).
/// The game itself is the web build in ../dist; progress is kept in the webview's local storage.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running skadoosh play");
}
