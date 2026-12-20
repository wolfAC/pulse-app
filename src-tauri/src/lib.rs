#[cfg(not(target_os = "ios"))]
mod llm;
#[cfg(target_os = "ios")]
#[path = "llm_unavailable.rs"]
mod llm;
mod oauth;
#[cfg(not(target_os = "ios"))]
mod stt;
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
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }));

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
            }
            let _ = app;
            Ok(())
        })
        .manage(oauth::OAuthServer::default())
        .manage(llm::LlmState::default())
        .manage(stt::SttState::default())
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
