//! Background update checker (desktop).
//!
//! Runs on its own thread, so a new release is found while the window is hidden in the tray, where a
//! webview's timers may be throttled. Only the finding happens here: it emits `app-update-available`
//! and the web side records the notification, shows the OS alert once per version and owns the download
//! popup. Needs the updater plugin, so it does nothing in dev and debug builds (no `updater` config).

use std::{
    thread,
    time::{Duration, Instant},
};

use serde::Serialize;
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::UpdaterExt;

/// Wait after launch so the check does not compete with start-up (the web side also checks at launch).
const FIRST_DELAY: Duration = Duration::from_secs(45);
const INTERVAL: Duration = Duration::from_secs(6 * 60 * 60);
/// Sleep in short slices: a long sleep does not count time the computer was suspended.
const SLICE: Duration = Duration::from_secs(30);

#[derive(Clone, Serialize)]
struct Found {
    version: String,
    notes: Option<String>,
}

pub fn start(app: &AppHandle) {
    let app = app.clone();
    thread::spawn(move || {
        let mut next = Instant::now() + FIRST_DELAY;
        loop {
            thread::sleep(SLICE);
            if Instant::now() < next {
                continue;
            }
            next = Instant::now() + INTERVAL;
            // Offline, no release yet, or a release without this platform: try again next time.
            if let Some(found) = check(&app) {
                let _ = app.emit("app-update-available", found);
            }
        }
    });
}

fn check(app: &AppHandle) -> Option<Found> {
    let updater = app.updater().ok()?;
    let update = tauri::async_runtime::block_on(updater.check()).ok()??;
    Some(Found {
        version: update.version,
        notes: update.body,
    })
}
