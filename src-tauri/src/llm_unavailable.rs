//! Stand-in for `llm.rs` on targets where the native model runtime has not been built or tested
//! (iOS). The commands exist so the frontend gets a clear error and falls back to its other engine.

use serde::Deserialize;
use tauri::ipc::Channel;

const MESSAGE: &str = "The native on-device model is not available on this platform yet.";

#[derive(Default)]
pub struct LlmState;

#[derive(Deserialize)]
pub struct Ignored(#[allow(dead_code)] serde_json::Value);

#[tauri::command]
pub fn llm_device_info() -> Result<(), String> {
    Err(MESSAGE.into())
}

#[tauri::command]
pub async fn llm_load(_spec: Ignored, _on_progress: Channel<serde_json::Value>) -> Result<(), String> {
    Err(MESSAGE.into())
}

#[tauri::command]
pub async fn llm_chat(
    _messages: Ignored,
    _options: Ignored,
    _on_event: Channel<serde_json::Value>,
) -> Result<(), String> {
    Err(MESSAGE.into())
}

#[tauri::command]
pub fn llm_abort() {}

#[tauri::command]
pub fn llm_unload() -> Result<(), String> {
    Ok(())
}

#[tauri::command]
pub fn llm_delete_models() -> Result<u64, String> {
    Ok(0)
}
