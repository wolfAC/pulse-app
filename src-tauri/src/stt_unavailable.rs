//! Stand-in for `stt.rs` on iOS only, where the native speech model has not been built or tested (Android uses the real `stt.rs`).
//! The commands exist so the frontend gets a clear answer and keeps typing as the way to talk to the assistant.

use serde::{Deserialize, Serialize};
use tauri::ipc::{Channel, Request};

const MESSAGE: &str = "Voice input is not available on this platform yet.";

#[derive(Default)]
pub struct SttState;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SttInfo {
    available: bool,
}

#[derive(Deserialize)]
pub struct Ignored(#[allow(dead_code)] serde_json::Value);

#[tauri::command]
pub fn stt_info() -> SttInfo {
    SttInfo { available: false }
}

#[tauri::command]
pub async fn stt_load(_spec: Ignored, _on_progress: Channel<serde_json::Value>) -> Result<(), String> {
    Err(MESSAGE.into())
}

#[tauri::command]
pub async fn stt_transcribe(_request: Request<'_>) -> Result<String, String> {
    Err(MESSAGE.into())
}

#[tauri::command]
pub async fn stt_transcribe_b64(_audio: String) -> Result<String, String> {
    Err(MESSAGE.into())
}

#[tauri::command]
pub fn stt_unload() -> Result<(), String> {
    Ok(())
}

#[tauri::command]
pub fn stt_delete_models() -> Result<u64, String> {
    Ok(0)
}
