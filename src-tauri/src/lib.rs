#[cfg(not(target_os = "ios"))]
mod llm;
#[cfg(target_os = "ios")]
#[path = "llm_unavailable.rs"]
mod llm;
#[cfg(target_os = "ios")]
mod ios_webview;
mod oauth;
mod reminders;
#[cfg(not(target_os = "ios"))]
mod stt;
mod tray;
#[cfg(desktop)]
mod updates;
#[cfg(target_os = "ios")]
#[path = "stt_unavailable.rs"]
mod stt;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    // A second launch focuses the running window instead of opening another one.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        tray::show_main(app);
    }));

    // Launch at login starts hidden in the tray (see `tray::started_minimized`).
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_autostart::init(
        tauri_plugin_autostart::MacosLauncher::LaunchAgent,
        Some(vec!["--minimized"]),
    ));

    #[cfg(desktop)]
    let builder = builder.manage(tray::TrayState::default());

    // iOS Google sign-in runs in the system's in-app auth sheet (the loopback flow can't work there:
    // iOS suspends the app while the browser is in front).
    #[cfg(target_os = "ios")]
    let builder = builder.plugin(tauri_plugin_auth_session::init());

    builder
        .setup(|app| {
            // The updater needs a signing public key + endpoint, supplied by
            // src-tauri/tauri.release.conf.json in release builds. Dev and debug
            // builds have no `updater` config, so the plugin is simply not loaded.
            #[cfg(desktop)]
            if app.config().plugins.0.contains_key("updater") {
                app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;
                app.handle().plugin(tauri_plugin_process::init())?;
                updates::start(app.handle());
            }
            #[cfg(desktop)]
            {
                tray::init(app.handle());
                reminders::start(app.handle());
                // Started by launch-at-login: stay in the tray, no window. Only when there is a tray
                // to come back from.
                if tray::started_minimized() && tray::hides_on_close(app.handle()) {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.hide();
                    }
                    #[cfg(target_os = "macos")]
                    let _ = app.handle().set_dock_visibility(false);
                }
            }
            #[cfg(target_os = "ios")]
            ios_webview::fit_to_screen(app.handle());
            let _ = app;
            Ok(())
        })
        // The close button hides the window to the tray (when that is on and available) so reminders
        // keep firing. Only the close button: Cmd/Ctrl+Q, the tray's Quit and the updater restart exit.
        .on_window_event(|window, event| {
            #[cfg(desktop)]
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" && tray::hides_on_close(window.app_handle()) {
                    api.prevent_close();
                    let _ = window.hide();
                    tray::on_hidden(window.app_handle());
                }
            }
            #[cfg(not(desktop))]
            let _ = (window, event);
        })
        .manage(oauth::OAuthServer::default())
        .manage(llm::LlmState::default())
        .manage(stt::SttState::default())
        .manage(reminders::ReminderScheduler::default())
        .invoke_handler(tauri::generate_handler![
            oauth::start_oauth_server,
            oauth::stop_oauth_server,
            oauth::google_token_request,
            llm::llm_device_info,
            llm::llm_load,
            llm::llm_chat,
            llm::llm_abort,
            llm::llm_unload,
            llm::llm_delete_models,
            stt::stt_info,
            stt::stt_load,
            stt::stt_transcribe,
            stt::stt_transcribe_b64,
            stt::stt_unload,
            stt::stt_delete_models,
            reminders::reminders_sync,
            reminders::reminders_clear,
            tray::background_state,
            tray::set_tray_enabled,
            tray::set_autostart,
        ])
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_deep_link::init())
        .run(tauri::generate_context!())
        .expect("error while running Pulse");
}
