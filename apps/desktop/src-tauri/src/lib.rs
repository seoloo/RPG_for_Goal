//! Desktop agent: watches the foreground app and hands segments to the web UI,
//! which classifies and uploads them. Rust owns only OS access; game logic
//! stays in TypeScript (@rpg/core) so every platform shares it.

mod adult_filter;
mod power;
mod secure_store;
mod watcher;

use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        // A second launch focuses the existing agent instead of starting another watcher.
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        // Quota reminder toast. The web UI decides when; Rust only shows it.
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            secure_store::secret_get,
            secure_store::secret_set,
            secure_store::secret_delete,
            watcher::minimize_foreground,
            watcher::close_foreground,
            adult_filter::adult_filter_active,
            power::ack_offline,
        ])
        .setup(|app| {
            watcher::spawn(app.handle().clone());
            power::spawn(app.handle().clone());
            Ok(())
        })
        // Closing the window only hides it; the watcher keeps running.
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running RPG for Goal desktop agent");
}
