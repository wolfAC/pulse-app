//! System tray and background-process settings (desktop only).
//!
//! With the tray on, closing the window hides it instead of quitting, so the reminder scheduler
//! (`reminders.rs`) keeps running. "Quit Pulse" in the tray menu is the real exit. Two settings live
//! here because the window-close handler has to know them with no webview: whether to keep running in
//! the tray (`desktop-prefs.json`) and launch at login (the autostart plugin).
//!
//! On mobile there is no tray: the commands exist so the handler list is the same everywhere, and report
//! "unavailable".

use serde::{Deserialize, Serialize};
use tauri::AppHandle;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackgroundState {
    tray_available: bool,
    tray_enabled: bool,
    autostart: bool,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
struct DesktopPrefs {
    /// Closing the window hides it to the tray (default on).
    tray_enabled: bool,
    /// The one-time "still running in the tray" notice has been shown.
    notice_shown: bool,
}

impl Default for DesktopPrefs {
    fn default() -> Self {
        Self {
            tray_enabled: true,
            notice_shown: false,
        }
    }
}

#[cfg(desktop)]
mod desktop {
    use std::{
        fs,
        path::PathBuf,
        sync::{
            atomic::{AtomicBool, Ordering},
            Mutex,
        },
    };

    use tauri::{
        menu::{Menu, MenuItem, PredefinedMenuItem},
        tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
        AppHandle, Manager,
    };
    use tauri_plugin_autostart::ManagerExt as _;
    use tauri_plugin_notification::NotificationExt;

    use super::{BackgroundState, DesktopPrefs};

    const TRAY_ID: &str = "pulse-tray";

    #[derive(Default)]
    pub struct TrayState {
        prefs: Mutex<DesktopPrefs>,
        available: AtomicBool,
        next: Mutex<Option<MenuItem<tauri::Wry>>>,
    }

    fn prefs_path(app: &AppHandle) -> Option<PathBuf> {
        let dir = app.path().app_data_dir().ok()?;
        fs::create_dir_all(&dir).ok()?;
        Some(dir.join("desktop-prefs.json"))
    }

    fn save_prefs(app: &AppHandle, prefs: &DesktopPrefs) {
        if let (Some(path), Ok(json)) = (prefs_path(app), serde_json::to_string(prefs)) {
            let _ = fs::write(path, json);
        }
    }

    /// Shows, un-minimizes and focuses the main window (and the Dock icon on macOS).
    pub fn show_main(app: &AppHandle) {
        #[cfg(target_os = "macos")]
        let _ = app.set_dock_visibility(true);
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }

    /// Builds the tray icon and loads the saved settings. Call once from `setup`.
    /// If the system has no tray, the app simply keeps quitting on close.
    pub fn init(app: &AppHandle) {
        let state = app.state::<TrayState>();
        if let Some(path) = prefs_path(app) {
            if let Ok(text) = fs::read_to_string(path) {
                if let Ok(saved) = serde_json::from_str::<DesktopPrefs>(&text) {
                    *state.prefs.lock().unwrap() = saved;
                }
            }
        }

        match build_tray(app) {
            Ok(next) => {
                *state.next.lock().unwrap() = Some(next);
                state.available.store(true, Ordering::SeqCst);
                refresh_next_label(app);
            }
            Err(e) => eprintln!("[tray] unavailable, closing the window will quit: {e}"),
        }
    }

    fn build_tray(app: &AppHandle) -> tauri::Result<MenuItem<tauri::Wry>> {
        let open = MenuItem::with_id(app, "open", "Open Pulse", true, None::<&str>)?;
        let next = MenuItem::with_id(app, "next", "No upcoming reminders", false, None::<&str>)?;
        let quit = MenuItem::with_id(app, "quit", "Quit Pulse", true, None::<&str>)?;
        let menu = Menu::with_items(
            app,
            &[
                &open,
                &next,
                &PredefinedMenuItem::separator(app)?,
                &quit,
            ],
        )?;

        let mut builder = TrayIconBuilder::with_id(TRAY_ID)
            .tooltip("Pulse")
            .menu(&menu)
            // A left click opens the window; the menu is for the right click.
            .show_menu_on_left_click(false)
            .on_menu_event(|app, event| match event.id.as_ref() {
                "open" => show_main(app),
                "quit" => app.exit(0),
                _ => {}
            })
            .on_tray_icon_event(|tray, event| {
                if let TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                } = event
                {
                    show_main(tray.app_handle());
                }
            });
        if let Some(icon) = app.default_window_icon() {
            builder = builder.icon(icon.clone());
        }
        builder.build(app)?;
        Ok(next)
    }

    /// Rewrites the disabled "Next reminder" line in the tray menu.
    pub fn refresh_next_label(app: &AppHandle) {
        let state = app.state::<TrayState>();
        let guard = state.next.lock().unwrap();
        let Some(item) = guard.as_ref() else { return };
        let text = match crate::reminders::next_reminder(app) {
            Some(r) => format!("Next: {}", first_line(&r.body)),
            None => "No upcoming reminders".to_string(),
        };
        let _ = item.set_text(text);
    }

    fn first_line(s: &str) -> String {
        let line = s.lines().next().unwrap_or("");
        if line.chars().count() > 48 {
            let cut: String = line.chars().take(47).collect();
            format!("{cut}…")
        } else {
            line.to_string()
        }
    }

    /// Whether the window's close button should hide to the tray instead of quitting.
    pub fn hides_on_close(app: &AppHandle) -> bool {
        let state = app.state::<TrayState>();
        state.available.load(Ordering::SeqCst) && state.prefs.lock().unwrap().tray_enabled
    }

    /// Runs after the window was hidden to the tray: drop the Dock icon, and say so once.
    pub fn on_hidden(app: &AppHandle) {
        #[cfg(target_os = "macos")]
        let _ = app.set_dock_visibility(false);

        let state = app.state::<TrayState>();
        let mut prefs = state.prefs.lock().unwrap();
        if !prefs.notice_shown {
            prefs.notice_shown = true;
            save_prefs(app, &prefs);
            let _ = app
                .notification()
                .builder()
                .title("Pulse is still running")
                .body("It stays in the tray so your reminders arrive. Quit it from the tray menu.")
                .show();
        }
    }

    /// True when the app was started by launch-at-login and should come up hidden.
    pub fn started_minimized() -> bool {
        std::env::args().any(|a| a == "--minimized")
    }

    pub fn state(app: &AppHandle) -> Result<BackgroundState, String> {
        let t = app.state::<TrayState>();
        let tray_enabled = t.prefs.lock().unwrap().tray_enabled;
        Ok(BackgroundState {
            tray_available: t.available.load(Ordering::SeqCst),
            tray_enabled,
            autostart: app.autolaunch().is_enabled().unwrap_or(false),
        })
    }

    pub fn set_enabled(app: &AppHandle, enabled: bool) {
        let state = app.state::<TrayState>();
        let mut prefs = state.prefs.lock().unwrap();
        prefs.tray_enabled = enabled;
        save_prefs(app, &prefs);
    }

    pub fn set_autostart(app: &AppHandle, enabled: bool) -> Result<(), String> {
        let launch = app.autolaunch();
        if enabled { launch.enable() } else { launch.disable() }.map_err(|e| e.to_string())
    }
}

#[cfg(desktop)]
pub use desktop::{hides_on_close, init, on_hidden, refresh_next_label, show_main, started_minimized, TrayState};

#[cfg(not(desktop))]
pub fn refresh_next_label(_app: &AppHandle) {}

#[cfg(desktop)]
#[tauri::command]
pub fn background_state(app: AppHandle) -> Result<BackgroundState, String> {
    desktop::state(&app)
}

#[cfg(desktop)]
#[tauri::command]
pub fn set_tray_enabled(app: AppHandle, enabled: bool) -> Result<(), String> {
    desktop::set_enabled(&app, enabled);
    Ok(())
}

#[cfg(desktop)]
#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    desktop::set_autostart(&app, enabled)
}

#[cfg(not(desktop))]
#[tauri::command]
pub fn background_state() -> BackgroundState {
    BackgroundState {
        tray_available: false,
        tray_enabled: false,
        autostart: false,
    }
}

#[cfg(not(desktop))]
#[tauri::command]
pub fn set_tray_enabled(_enabled: bool) {}

#[cfg(not(desktop))]
#[tauri::command]
pub fn set_autostart(_enabled: bool) {}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tray_is_on_by_default_and_notice_unseen() {
        let p = DesktopPrefs::default();
        assert!(p.tray_enabled);
        assert!(!p.notice_shown);
    }

    #[test]
    fn missing_fields_fall_back_to_defaults() {
        let p: DesktopPrefs = serde_json::from_str("{}").unwrap();
        assert!(p.tray_enabled);
    }
}
