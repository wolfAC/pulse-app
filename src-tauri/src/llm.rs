//! On-device language model for the assistant, run natively with llama.cpp.
//!
//! The webview talks to it through five commands: `llm_device_info`, `llm_load`, `llm_chat`,
//! `llm_abort` and `llm_unload`. Weights are GGUF files downloaded into the app data folder,
//! checked against a SHA-256 the frontend supplies, and kept between launches.
//!
//! Only one model is loaded and only one reply is generated at a time.

use std::{
    fs,
    io::{Read, Seek, SeekFrom, Write},
    num::NonZeroU32,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex, OnceLock,
    },
    time::{Duration, Instant},
};

use futures_util::StreamExt;
use llama_cpp_2::{
    context::params::LlamaContextParams,
    llama_backend::LlamaBackend,
    llama_batch::LlamaBatch,
    model::{params::LlamaModelParams, LlamaChatMessage, LlamaModel},
    sampling::LlamaSampler,
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{ipc::Channel, AppHandle, Manager, State};

/// Tokens of context per reply: prompt plus answer. The assistant's prompts stay well under this.
const CONTEXT_TOKENS: u32 = 4096;

static BACKEND: OnceLock<Result<LlamaBackend, String>> = OnceLock::new();

fn backend() -> Result<&'static LlamaBackend, String> {
    BACKEND
        .get_or_init(|| {
            // llama.cpp prints a line per graph node per token; with logging on that dominates
            // generation time, so keep it quiet.
            llama_cpp_2::send_logs_to_tracing(llama_cpp_2::LogOptions::default().with_logs_enabled(false));
            LlamaBackend::init().map_err(|e| format!("Could not start the model runtime: {e}"))
        })
        .as_ref()
        .map_err(Clone::clone)
}

struct Loaded {
    id: String,
    model: Arc<LlamaModel>,
}

#[derive(Default)]
pub struct LlmState {
    loaded: Mutex<Option<Loaded>>,
    abort: Arc<AtomicBool>,
    /// Held while a load or a reply is running, so two never overlap.
    busy: Arc<AtomicBool>,
}

/// Clears `busy` when the job ends, however it ends.
struct BusyGuard(Arc<AtomicBool>);
impl BusyGuard {
    fn take(flag: &Arc<AtomicBool>) -> Result<Self, String> {
        if flag.swap(true, Ordering::SeqCst) {
            return Err("The assistant is already working on something.".into());
        }
        Ok(Self(flag.clone()))
    }
}
impl Drop for BusyGuard {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceInfo {
    /// "metal" when GPU offload was switched on, otherwise "cpu".
    backend: &'static str,
    cpu_cores: usize,
    os: &'static str,
    arch: &'static str,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelSpec {
    pub(crate) id: String,
    pub(crate) url: String,
    pub(crate) file_name: String,
    pub(crate) sha256: String,
    pub(crate) size_bytes: u64,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct LoadProgress {
    pub(crate) progress: f32,
    pub(crate) text: String,
}

#[derive(Deserialize)]
pub struct ChatMessage {
    role: String,
    content: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatOptions {
    temperature: Option<f32>,
    max_tokens: Option<u32>,
    /// A GBNF grammar the reply must follow (the calculator's JSON spec). When it cannot be used the
    /// reply is generated without it, and the web app checks the result strictly either way.
    grammar: Option<String>,
}

#[derive(Serialize, Clone)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum ChatEvent {
    #[serde(rename_all = "camelCase")]
    Token { text: String },
    #[serde(rename_all = "camelCase")]
    Stats { prompt_tokens_per_sec: f32, generation_tokens_per_sec: f32 },
}

/// Layers to offload to the GPU. Off by default. On the Intel Mac this was developed on (discrete
/// Radeon Pro 560X: no unified memory, no simdgroup matmul) Metal generated about 4 tokens/s against
/// about 59 tokens/s on the CPU for the same 0.5B model. Apple Silicon has not been measured yet, so
/// `PULSE_LLM_GPU_LAYERS=999` turns offload on (macOS builds only) for that test.
fn gpu_layers() -> u32 {
    std::env::var("PULSE_LLM_GPU_LAYERS").ok().and_then(|v| v.parse().ok()).unwrap_or(0)
}

#[tauri::command]
pub fn llm_device_info() -> DeviceInfo {
    DeviceInfo {
        backend: if gpu_layers() > 0 { "metal" } else { "cpu" },
        cpu_cores: std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4),
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    }
}

fn models_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("No place to store the model: {e}"))?
        .join("models");
    fs::create_dir_all(&dir).map_err(|e| format!("Could not create the model folder: {e}"))?;
    Ok(dir)
}

/// A file name from the frontend must stay inside the model folder.
fn safe_file_name(name: &str) -> Result<&str, String> {
    let ok = !name.is_empty()
        && name.ends_with(".gguf")
        && !name.contains(['/', '\\'])
        && !name.contains("..");
    if ok {
        Ok(name)
    } else {
        Err("Invalid model file name.".into())
    }
}

fn hash_file(path: &Path, on_progress: impl Fn(u64)) -> Result<String, String> {
    let mut file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; 1 << 20];
    let mut done = 0u64;
    loop {
        let n = file.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
        done += n as u64;
        on_progress(done);
    }
    Ok(hasher.finalize().iter().map(|b| format!("{b:02x}")).collect())
}

const MAX_DOWNLOAD_RETRIES: u32 = 8;
/// Half seconds to wait before reconnecting.
const RETRY_WAIT_STEPS: u32 = 4;
/// No bytes for this long counts as a dead connection.
const STALL_TIMEOUT: Duration = Duration::from_secs(20);

enum AttemptError {
    /// Worth another try: the connection dropped or stalled.
    Interrupted(String),
    /// Retrying will not help (cancelled, bad answer, disk full).
    Fatal(String),
}

/// One connection's worth of download, appending to `part_path` from wherever it stopped.
async fn download_attempt(
    spec: &ModelSpec,
    part_path: &Path,
    abort: &AtomicBool,
    report: &(impl Fn(f32, &str) + Send + Sync),
) -> Result<(), AttemptError> {
    let mut have = fs::metadata(part_path).map(|m| m.len()).unwrap_or(0);
    if have > spec.size_bytes {
        let _ = fs::remove_file(part_path);
        have = 0;
    }
    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .read_timeout(STALL_TIMEOUT)
        .build()
        .map_err(|e| AttemptError::Fatal(format!("Download failed: {e}")))?;
    let mut request = client.get(&spec.url);
    if have > 0 {
        request = request.header("Range", format!("bytes={have}-"));
    }
    let response = request.send().await.map_err(|e| AttemptError::Interrupted(format!("Download failed: {e}.")))?;
    let status = response.status();
    if !status.is_success() {
        let message = format!("Download failed: the server answered {status}.");
        return Err(if status.is_server_error() { AttemptError::Interrupted(message) } else { AttemptError::Fatal(message) });
    }
    // A server that ignores Range sends the whole file again, so start over.
    if have > 0 && status != reqwest::StatusCode::PARTIAL_CONTENT {
        have = 0;
    }
    let fatal = |m: String| AttemptError::Fatal(m);
    let mut file = fs::OpenOptions::new()
        .create(true)
        .write(true)
        .truncate(have == 0)
        .open(part_path)
        .map_err(|e| fatal(format!("Could not write the model file: {e}")))?;
    file.seek(SeekFrom::Start(have)).map_err(|e| fatal(e.to_string()))?;

    let mut stream = response.bytes_stream();
    let mut written = have;
    let mut last_report = Instant::now();
    while let Some(chunk) = stream.next().await {
        if abort.load(Ordering::SeqCst) {
            return Err(fatal("Download cancelled.".into()));
        }
        let chunk = match chunk {
            Ok(c) => c,
            Err(e) => {
                let _ = file.flush();
                return Err(AttemptError::Interrupted(format!("Download interrupted: {e}.")));
            }
        };
        file.write_all(&chunk).map_err(|e| fatal(format!("Could not write the model file (disk full?): {e}")))?;
        written += chunk.len() as u64;
        if last_report.elapsed().as_millis() > 250 {
            last_report = Instant::now();
            let mb = |b: u64| b / 1_000_000;
            report(
                // The last 5% of the bar is the integrity check.
                0.95 * written as f32 / spec.size_bytes as f32,
                &format!("Downloading {} of {} MB", mb(written), mb(spec.size_bytes)),
            );
        }
    }
    file.flush().map_err(|e| fatal(e.to_string()))?;
    if written != spec.size_bytes {
        return Err(AttemptError::Interrupted(format!("Download incomplete ({written} of {} bytes).", spec.size_bytes)));
    }
    Ok(())
}

/// Downloads `spec` into `final_path`, resuming a partial file, and verifies its hash.
pub(crate) async fn ensure_model_file(
    spec: &ModelSpec,
    final_path: &Path,
    abort: &AtomicBool,
    report: &(impl Fn(f32, &str) + Send + Sync),
) -> Result<(), String> {
    if let Ok(meta) = fs::metadata(final_path) {
        if meta.len() == spec.size_bytes {
            // Verified once and marked; a later launch only compares the size.
            if final_path.with_extension("gguf.ok").exists() {
                return Ok(());
            }
            // Complete but not marked: check it here. It is far too big to fetch again without a reason.
            let size = spec.size_bytes.max(1);
            let digest = hash_file(final_path, |done| report(done as f32 / size as f32, "Checking the model"))?;
            if digest.eq_ignore_ascii_case(&spec.sha256) {
                // A leftover second download has no use any more.
                let _ = fs::remove_file(final_path.with_extension("gguf.part"));
                fs::write(final_path.with_extension("gguf.ok"), b"").map_err(|e| e.to_string())?;
                return Ok(());
            }
            fs::remove_file(final_path).map_err(|e| e.to_string())?;
        }
    }

    let part_path = final_path.with_extension("gguf.part");

    // A phone that goes to the background freezes the connection without closing it. The per-read
    // timeout turns that stall into an error, and each retry resumes from the bytes already on disk.
    let mut failures = 0u32;
    loop {
        let have = fs::metadata(&part_path).map(|m| m.len()).unwrap_or(0);
        if have == spec.size_bytes {
            break;
        }
        match download_attempt(spec, &part_path, abort, report).await {
            Ok(()) => break,
            Err(AttemptError::Fatal(message)) => return Err(message),
            Err(AttemptError::Interrupted(message)) => {
                let now = fs::metadata(&part_path).map(|m| m.len()).unwrap_or(0);
                // Progress made before the drop means the link works; only count attempts that got nowhere.
                failures = if now > have { 0 } else { failures + 1 };
                if failures >= MAX_DOWNLOAD_RETRIES {
                    return Err(format!("{message} Try again to resume."));
                }
                report(0.95 * now as f32 / spec.size_bytes.max(1) as f32, "Connection lost, reconnecting");
                for _ in 0..RETRY_WAIT_STEPS {
                    if abort.load(Ordering::SeqCst) {
                        return Err("Download cancelled.".into());
                    }
                    tauri::async_runtime::spawn_blocking(|| std::thread::sleep(Duration::from_millis(500)))
                        .await
                        .map_err(|e| e.to_string())?;
                }
            }
        }
    }

    report(0.95, "Checking the download");
    let size = spec.size_bytes.max(1);
    let digest = hash_file(&part_path, |done| {
        report(0.95 + 0.05 * done as f32 / size as f32, "Checking the download");
    })?;
    if !digest.eq_ignore_ascii_case(&spec.sha256) {
        let _ = fs::remove_file(&part_path);
        return Err("The downloaded model failed its integrity check and was removed. Try again.".into());
    }
    fs::rename(&part_path, final_path).map_err(|e| format!("Could not save the model: {e}"))?;
    fs::write(final_path.with_extension("gguf.ok"), b"").map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn llm_load(
    app: AppHandle,
    state: State<'_, LlmState>,
    spec: ModelSpec,
    on_progress: Channel<LoadProgress>,
) -> Result<(), String> {
    let _busy = BusyGuard::take(&state.busy)?;
    state.abort.store(false, Ordering::SeqCst);

    if state.loaded.lock().map_err(|_| "state poisoned")?.as_ref().is_some_and(|l| l.id == spec.id) {
        return Ok(());
    }
    // Free the previous model before reading the next one into memory.
    state.loaded.lock().map_err(|_| "state poisoned")?.take();

    let file_name = safe_file_name(&spec.file_name)?.to_string();
    let path = models_dir(&app)?.join(file_name);

    let channel = on_progress.clone();
    let report = move |progress: f32, text: &str| {
        let _ = channel.send(LoadProgress { progress, text: text.to_string() });
    };
    ensure_model_file(&spec, &path, &state.abort, &report).await?;

    report(0.97, "Loading the model");
    let id = spec.id.clone();
    let model = tauri::async_runtime::spawn_blocking(move || -> Result<LlamaModel, String> {
        let backend = backend()?;
        let params = LlamaModelParams::default().with_n_gpu_layers(gpu_layers());
        LlamaModel::load_from_file(backend, &path, &params).map_err(|e| {
            // Have it checked again next time: a damaged file is replaced, a good one is kept.
            let _ = fs::remove_file(path.with_extension("gguf.ok"));
            format!("The model could not be loaded: {e}")
        })
    })
    .await
    .map_err(|e| format!("Loading was interrupted: {e}"))??;

    *state.loaded.lock().map_err(|_| "state poisoned")? = Some(Loaded { id, model: Arc::new(model) });
    report(1.0, "Ready");
    Ok(())
}

#[tauri::command]
pub async fn llm_chat(
    state: State<'_, LlmState>,
    messages: Vec<ChatMessage>,
    options: ChatOptions,
    on_event: Channel<ChatEvent>,
) -> Result<(), String> {
    let _busy = BusyGuard::take(&state.busy)?;
    state.abort.store(false, Ordering::SeqCst);
    let model = state
        .loaded
        .lock()
        .map_err(|_| "state poisoned")?
        .as_ref()
        .map(|l| l.model.clone())
        .ok_or("The model is not loaded.")?;
    let abort = state.abort.clone();

    tauri::async_runtime::spawn_blocking(move || {
        generate(&model, &messages, &options, &abort, &mut |event| {
            on_event.send(event).map_err(|e| e.to_string())
        })
    })
        .await
        .map_err(|e| format!("The reply was interrupted: {e}"))?
}

fn generate(
    model: &LlamaModel,
    messages: &[ChatMessage],
    options: &ChatOptions,
    abort: &AtomicBool,
    on_event: &mut dyn FnMut(ChatEvent) -> Result<(), String>,
) -> Result<(), String> {
    let backend = backend()?;
    let chat: Vec<LlamaChatMessage> = messages
        .iter()
        .map(|m| LlamaChatMessage::new(m.role.clone(), m.content.clone()).map_err(|e| e.to_string()))
        .collect::<Result<_, _>>()?;
    let template = model.chat_template(None).map_err(|_| "This model has no chat template.".to_string())?;
    let prompt = model.apply_chat_template(&template, &chat, true).map_err(|e| e.to_string())?;

    let vocab = model.vocab();
    // The template already writes the special tokens, so none are added on top.
    let tokens = vocab.tokenize(prompt.as_bytes(), false, true);
    let max_new = options.max_tokens.unwrap_or(256);
    if tokens.len() as u32 + max_new + 8 > CONTEXT_TOKENS {
        return Err("That question and its facts are too long for the on-device model.".into());
    }

    let threads = std::thread::available_parallelism().map(|n| n.get() as i32).unwrap_or(4).max(1);
    let ctx_params = LlamaContextParams::default()
        .with_n_ctx(NonZeroU32::new(CONTEXT_TOKENS))
        .with_n_threads(threads)
        .with_n_threads_batch(threads);
    let mut ctx = model.new_context(backend, ctx_params).map_err(|e| format!("Could not start the reply: {e}"))?;

    let mut batch = LlamaBatch::new(tokens.len().max(512), 1);
    let last = tokens.len() as i32 - 1;
    for (i, token) in tokens.iter().enumerate() {
        batch.add(*token, i as i32, &[0], i as i32 == last).map_err(|e| e.to_string())?;
    }

    let temperature = options.temperature.unwrap_or(0.2);
    let pick = || {
        if temperature <= 0.0 {
            vec![LlamaSampler::greedy()]
        } else {
            vec![LlamaSampler::temp(temperature), LlamaSampler::dist(1234)]
        }
    };
    // The grammar sampler narrows the allowed tokens first; greedy or temperature then picks among them.
    let mut sampler = match options.grammar.as_deref().map(|g| LlamaSampler::grammar(model, g, "root")) {
        Some(Ok(grammar)) => LlamaSampler::chain_simple([vec![grammar], pick()].concat()),
        _ => LlamaSampler::chain_simple(pick()),
    };

    let prefill_started = Instant::now();
    ctx.decode(&mut batch).map_err(|e| format!("The model failed on the question: {e}"))?;
    let prefill_secs = prefill_started.elapsed().as_secs_f32().max(0.001);

    let decode_started = Instant::now();
    let mut generated = 0u32;
    let mut position = tokens.len() as i32;
    // Token pieces can end mid-character; hold the incomplete bytes until the next piece.
    let mut pending: Vec<u8> = Vec::new();

    while generated < max_new && !abort.load(Ordering::SeqCst) {
        // `sample` also accepts the token into the sampler chain. Accepting it a second time is
        // harmless for greedy sampling but corrupts a grammar sampler's state and aborts llama.cpp.
        let token = sampler.sample(&ctx, batch.n_tokens() - 1);
        if vocab.is_eog(token) {
            break;
        }
        pending.extend(vocab.token_to_piece(token, false, None));
        let valid_up_to = match std::str::from_utf8(&pending) {
            Ok(_) => pending.len(),
            Err(e) => e.valid_up_to(),
        };
        if valid_up_to > 0 {
            let text = String::from_utf8_lossy(&pending[..valid_up_to]).into_owned();
            pending.drain(..valid_up_to);
            on_event(ChatEvent::Token { text })?;
        }
        generated += 1;

        batch.clear();
        batch.add(token, position, &[0], true).map_err(|e| e.to_string())?;
        position += 1;
        ctx.decode(&mut batch).map_err(|e| format!("The model failed while answering: {e}"))?;
    }

    let decode_secs = decode_started.elapsed().as_secs_f32().max(0.001);
    on_event(ChatEvent::Stats {
        prompt_tokens_per_sec: tokens.len() as f32 / prefill_secs,
        generation_tokens_per_sec: generated as f32 / decode_secs,
    })?;
    Ok(())
}

#[tauri::command]
pub fn llm_abort(state: State<'_, LlmState>) {
    state.abort.store(true, Ordering::SeqCst);
}

#[tauri::command]
pub fn llm_unload(state: State<'_, LlmState>) -> Result<(), String> {
    state.abort.store(true, Ordering::SeqCst);
    state.loaded.lock().map_err(|_| "state poisoned")?.take();
    Ok(())
}

/// Deletes downloaded models (a person freeing space), except the file named `keep_file` when
/// given. Returns the bytes freed.
#[tauri::command]
pub fn llm_delete_models(
    app: AppHandle,
    state: State<'_, LlmState>,
    keep_file: Option<String>,
) -> Result<u64, String> {
    let dir = models_dir(&app)?;
    if keep_file.is_none() {
        state.loaded.lock().map_err(|_| "state poisoned")?.take();
    }
    delete_models_in(&dir, keep_file.as_deref()).map_err(|e| e.to_string())
}

/// The kept model keeps its `.ok` mark too. Without it the next start would take the file for unchecked.
fn delete_models_in(dir: &Path, keep_file: Option<&str>) -> std::io::Result<u64> {
    let mut freed = 0u64;
    for entry in fs::read_dir(dir)?.flatten() {
        if keep_file.is_some_and(|k| entry.file_name().to_string_lossy().starts_with(k)) {
            continue;
        }
        freed += entry.metadata().map(|m| m.len()).unwrap_or(0);
        let _ = fs::remove_file(entry.path());
    }
    Ok(freed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn file_names_cannot_leave_the_model_folder() {
        assert!(safe_file_name("qwen2.5-0.5b-instruct-q4_k_m.gguf").is_ok());
        for bad in ["", "model.bin", "../x.gguf", "a/b.gguf", "a\\b.gguf", "..gguf/.."] {
            assert!(safe_file_name(bad).is_err(), "{bad} should be refused");
        }
    }

    #[test]
    fn hashes_a_file_in_hex() {
        let path = std::env::temp_dir().join("pulse-llm-hash-test.bin");
        fs::write(&path, b"abc").unwrap();
        let digest = hash_file(&path, |_| {}).unwrap();
        let _ = fs::remove_file(&path);
        assert_eq!(digest, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }

    /// "abc" as a finished model, with an address that can't be reached: any download fails the test.
    fn finished_model(name: &str) -> (std::path::PathBuf, std::path::PathBuf, ModelSpec) {
        let dir = std::env::temp_dir().join(name);
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("m.gguf");
        fs::write(&path, b"abc").unwrap();
        let spec = ModelSpec {
            id: "x".into(),
            url: "http://127.0.0.1:1/unused".into(),
            file_name: "m.gguf".into(),
            sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad".into(),
            size_bytes: 3,
        };
        (dir, path, spec)
    }

    #[test]
    fn a_finished_model_without_its_mark_is_checked_not_downloaded() {
        let (dir, path, spec) = finished_model("pulse-llm-no-mark");
        fs::write(path.with_extension("gguf.part"), b"a").unwrap();
        let abort = AtomicBool::new(false);
        tauri::async_runtime::block_on(ensure_model_file(&spec, &path, &abort, &|_, _| {})).unwrap();
        assert!(path.exists() && path.with_extension("gguf.ok").exists());
        assert!(!path.with_extension("gguf.part").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn freeing_space_keeps_the_mark_of_the_kept_model() {
        let (dir, path, _) = finished_model("pulse-llm-keep-mark");
        fs::write(path.with_extension("gguf.ok"), b"").unwrap();
        fs::write(dir.join("old.gguf"), b"12345").unwrap();
        fs::write(dir.join("old.gguf.ok"), b"").unwrap();
        assert_eq!(delete_models_in(&dir, Some("m.gguf")).unwrap(), 5);
        assert!(path.exists() && path.with_extension("gguf.ok").exists());
        assert!(!dir.join("old.gguf").exists() && !dir.join("old.gguf.ok").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_wrong_hash_removes_the_download() {
        let dir = std::env::temp_dir().join("pulse-llm-bad-hash");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("m.gguf");
        // A complete .part file with the right size but the wrong content.
        fs::write(path.with_extension("gguf.part"), b"abc").unwrap();
        let spec = ModelSpec {
            id: "x".into(),
            url: "http://127.0.0.1:1/unused".into(),
            file_name: "m.gguf".into(),
            sha256: "0".repeat(64),
            size_bytes: 3,
        };
        let abort = AtomicBool::new(false);
        let result = tauri::async_runtime::block_on(ensure_model_file(&spec, &path, &abort, &|_, _| {}));
        assert!(result.unwrap_err().contains("integrity check"));
        assert!(!path.with_extension("gguf.part").exists());
        assert!(!path.exists());
        let _ = fs::remove_dir_all(&dir);
    }

    /// Real download and real reply with the smallest catalog model. Slow (about 490 MB), so it only
    /// runs on request: `cargo test llm::tests::real_model -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn real_model_answers_from_facts() {
        let dir = std::env::temp_dir().join("pulse-llm-test");
        fs::create_dir_all(&dir).unwrap();
        let spec = ModelSpec {
            id: "test".into(),
            url: "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf".into(),
            file_name: "qwen2.5-0.5b-instruct-q4_k_m.gguf".into(),
            sha256: "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db".into(),
            size_bytes: 491_400_032,
        };
        let path = dir.join(&spec.file_name);
        let abort = AtomicBool::new(false);
        let last = Mutex::new(-1.0f32);
        let report = |p: f32, t: &str| {
            let mut l = last.lock().unwrap();
            if p - *l >= 0.1 {
                *l = p;
                println!("  {:>3.0}% {t}", p * 100.0);
            }
        };
        tauri::async_runtime::block_on(ensure_model_file(&spec, &path, &abort, &report)).unwrap();

        let params = LlamaModelParams::default().with_n_gpu_layers(gpu_layers());
        let model = LlamaModel::load_from_file(backend().unwrap(), &path, &params).unwrap();
        let messages = vec![
            ChatMessage { role: "system".into(), content: "Answer using only the facts given. Facts: Top spending category: Food, 18000. Income 85000.".into() },
            ChatMessage { role: "user".into(), content: "What is my top spending category?".into() },
        ];
        let options = ChatOptions { temperature: Some(0.0), max_tokens: Some(48), grammar: None };
        let mut reply = String::new();
        let mut gen_speed = 0.0;
        generate(&model, &messages, &options, &abort, &mut |e| {
            match e {
                ChatEvent::Token { text } => reply.push_str(&text),
                ChatEvent::Stats { generation_tokens_per_sec, .. } => gen_speed = generation_tokens_per_sec,
            }
            Ok(())
        })
        .unwrap();
        println!("reply: {reply}\nspeed: {gen_speed:.1} tokens/s ({})", llm_device_info().backend);
        assert!(reply.to_lowercase().contains("food"), "reply was: {reply}");

        // Speed over a longer reply, after the first run has warmed everything up.
        let long = vec![ChatMessage { role: "user".into(), content: "Write 5 short tips for saving money.".into() }];
        let long_opts = ChatOptions { temperature: Some(0.0), max_tokens: Some(100), grammar: None };
        let mut long_speed = 0.0;
        generate(&model, &long, &long_opts, &abort, &mut |e| {
            if let ChatEvent::Stats { generation_tokens_per_sec, .. } = e {
                long_speed = generation_tokens_per_sec;
            }
            Ok(())
        })
        .unwrap();
        println!("long: {long_speed:.1} tokens/s");

        // Abort: a flag set before the loop stops generation immediately.
        abort.store(true, Ordering::SeqCst);
        let mut tokens = 0;
        generate(&model, &messages, &options, &abort, &mut |e| {
            if matches!(e, ChatEvent::Token { .. }) {
                tokens += 1;
            }
            Ok(())
        })
        .unwrap();
        assert_eq!(tokens, 0);
    }
    /// Runs every prompt in a JSONL file through a local model and writes the replies, for tuning
    /// prompts offline (the scoring is done by the web app's own code). Only runs on request:
    /// `PULSE_EVAL_MODEL=<.gguf> PULSE_EVAL_IN=<in.jsonl> PULSE_EVAL_OUT=<out.jsonl> \
    ///  cargo test llm::tests::run_prompt_file -- --ignored --nocapture`.
    /// Each input line is `{"messages":[{"role":"system","content":"..."},...]}`.
    #[test]
    #[ignore]
    fn run_prompt_file() {
        let model_path = std::env::var("PULSE_EVAL_MODEL").expect("set PULSE_EVAL_MODEL");
        let input = fs::read_to_string(std::env::var("PULSE_EVAL_IN").expect("set PULSE_EVAL_IN")).unwrap();
        let out_path = std::env::var("PULSE_EVAL_OUT").expect("set PULSE_EVAL_OUT");
        let max_tokens: u32 = std::env::var("PULSE_EVAL_MAX_TOKENS").ok().and_then(|v| v.parse().ok()).unwrap_or(120);

        let params = LlamaModelParams::default().with_n_gpu_layers(gpu_layers());
        let model = LlamaModel::load_from_file(backend().unwrap(), Path::new(&model_path), &params).unwrap();
        let abort = AtomicBool::new(false);
        let grammar = std::env::var("PULSE_EVAL_GRAMMAR").ok().and_then(|p| fs::read_to_string(p).ok());
        let options = ChatOptions { temperature: Some(0.0), max_tokens: Some(max_tokens), grammar };
        let mut lines = Vec::new();
        for line in input.lines().filter(|l| !l.trim().is_empty()) {
            let value: serde_json::Value = serde_json::from_str(line).unwrap();
            let messages: Vec<ChatMessage> = value["messages"]
                .as_array()
                .unwrap()
                .iter()
                .map(|m| ChatMessage {
                    role: m["role"].as_str().unwrap().into(),
                    content: m["content"].as_str().unwrap().into(),
                })
                .collect();
            let mut reply = String::new();
            generate(&model, &messages, &options, &abort, &mut |e| {
                if let ChatEvent::Token { text } = e {
                    reply.push_str(&text);
                }
                Ok(())
            })
            .unwrap();
            lines.push(serde_json::json!({ "reply": reply }).to_string());
        }
        fs::write(out_path, lines.join("\n") + "\n").unwrap();
    }
}
