//! Background reminder scheduler.
//!
//! The web side hands over every upcoming event reminder (`reminders_sync`); this module keeps them in
//! memory and in `reminders.json`, sleeps until the earliest is due and shows an OS notification. It runs
//! on its own thread, so reminders fire while the window is hidden in the tray, and after a restart
//! before the webview has even loaded. Desktop only: on mobile the commands are accepted and ignored
//! (Android schedules its own alarms from the web side).

use std::{
    fs,
    path::PathBuf,
    sync::{Condvar, Mutex},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_notification::NotificationExt;

/// A reminder whose time passed longer ago than this is dropped instead of fired (the app was off).
const GRACE_MS: i64 = 60 * 60 * 1000;
/// Longest single sleep. `wait_timeout` does not count time the computer was asleep, so waking up at
/// least this often lets the thread notice a reminder that came due while it slept.
const MAX_SLEEP: Duration = Duration::from_secs(30);
/// How many fired reminders to remember, so a late re-sync can't show one twice.
const FIRED_KEEP: usize = 300;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Reminder {
    pub id: String,
    #[serde(rename = "atMs")]
    pub at_ms: i64,
    pub title: String,
    pub body: String,
}

#[derive(Default, Serialize, Deserialize)]
struct Inner {
    items: Vec<Reminder>,
    /// "id@atMs" of reminders already shown, newest last.
    fired: Vec<String>,
}

#[derive(Default)]
pub struct ReminderScheduler {
    inner: Mutex<Inner>,
    wake: Condvar,
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn fired_key(r: &Reminder) -> String {
    format!("{}@{}", r.id, r.at_ms)
}

fn store_path(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_data_dir().ok()?;
    fs::create_dir_all(&dir).ok()?;
    Some(dir.join("reminders.json"))
}

fn persist(app: &AppHandle, inner: &Inner) {
    if let (Some(path), Ok(json)) = (store_path(app), serde_json::to_string(inner)) {
        let _ = fs::write(path, json);
    }
}

/// The earliest pending reminder, for the tray's "Next reminder" line.
pub fn next_reminder(app: &AppHandle) -> Option<Reminder> {
    let scheduler = app.state::<ReminderScheduler>();
    let inner = scheduler.inner.lock().ok()?;
    inner.items.iter().min_by_key(|r| r.at_ms).cloned()
}

/// Loads the saved reminders and starts the thread that fires them. Call once from `setup`.
#[cfg(desktop)]
pub fn start(app: &AppHandle) {
    let scheduler = app.state::<ReminderScheduler>();
    if let Some(path) = store_path(app) {
        if let Ok(text) = fs::read_to_string(path) {
            if let Ok(saved) = serde_json::from_str::<Inner>(&text) {
                if let Ok(mut inner) = scheduler.inner.lock() {
                    *inner = saved;
                }
            }
        }
    }
    let app = app.clone();
    std::thread::spawn(move || run(app));
}

#[cfg(desktop)]
fn run(app: AppHandle) {
    let scheduler = app.state::<ReminderScheduler>();
    let mut guard = match scheduler.inner.lock() {
        Ok(g) => g,
        Err(_) => return,
    };
    loop {
        let now = now_ms();
        let (due, rest): (Vec<Reminder>, Vec<Reminder>) =
            guard.items.drain(..).partition(|r| r.at_ms <= now);
        guard.items = rest;

        if !due.is_empty() {
            let to_show: Vec<Reminder> = due
                .into_iter()
                .filter(|r| now - r.at_ms <= GRACE_MS)
                .collect();
            for r in &to_show {
                guard.fired.push(fired_key(r));
            }
            let excess = guard.fired.len().saturating_sub(FIRED_KEEP);
            guard.fired.drain(..excess);
            persist(&app, &guard);

            // Show notifications without holding the lock, so a sync is never blocked behind the OS.
            drop(guard);
            for r in &to_show {
                let _ = app
                    .notification()
                    .builder()
                    .title(&r.title)
                    .body(&r.body)
                    .show();
            }
            if !to_show.is_empty() {
                // Lets the web side record it in the notification center without waiting for its tick.
                let _ = app.emit("reminder-fired", ());
                crate::tray::refresh_next_label(&app);
            }
            guard = match scheduler.inner.lock() {
                Ok(g) => g,
                Err(_) => return,
            };
            continue;
        }

        let wait = guard
            .items
            .iter()
            .map(|r| r.at_ms)
            .min()
            .map(|t| Duration::from_millis((t - now).max(1) as u64))
            .unwrap_or(MAX_SLEEP)
            .min(MAX_SLEEP);
        guard = match scheduler.wake.wait_timeout(guard, wait) {
            Ok((g, _)) => g,
            Err(_) => return,
        };
    }
}

/// Replaces the whole list of pending reminders with the one the web side just computed.
#[tauri::command]
pub fn reminders_sync(
    app: AppHandle,
    scheduler: State<'_, ReminderScheduler>,
    items: Vec<Reminder>,
) -> Result<(), String> {
    {
        let mut inner = scheduler.inner.lock().map_err(|e| e.to_string())?;
        let fired = inner.fired.clone();
        inner.items = items
            .into_iter()
            .filter(|r| !fired.contains(&fired_key(r)))
            .collect();
        persist(&app, &inner);
    }
    scheduler.wake.notify_all();
    crate::tray::refresh_next_label(&app);
    Ok(())
}

#[tauri::command]
pub fn reminders_clear(
    app: AppHandle,
    scheduler: State<'_, ReminderScheduler>,
) -> Result<(), String> {
    {
        let mut inner = scheduler.inner.lock().map_err(|e| e.to_string())?;
        inner.items.clear();
        persist(&app, &inner);
    }
    scheduler.wake.notify_all();
    crate::tray::refresh_next_label(&app);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fired_key_pairs_id_and_time() {
        let r = Reminder {
            id: "event:1:15".into(),
            at_ms: 42,
            title: "t".into(),
            body: "b".into(),
        };
        assert_eq!(fired_key(&r), "event:1:15@42");
    }

    #[test]
    fn reminder_reads_the_camel_case_the_web_sends() {
        let r: Reminder =
            serde_json::from_str(r#"{"id":"a","atMs":7,"title":"t","body":"b"}"#).unwrap();
        assert_eq!(r.at_ms, 7);
    }
}
