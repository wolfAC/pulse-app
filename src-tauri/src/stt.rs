//! On-device speech to text (whisper.cpp through `whisper-rs`). The webview records the microphone,
//! turns it into 16 kHz mono 16-bit samples and sends them here as raw bytes; the text goes back and
//! nothing is kept: no audio is written to disk and no network is used after the model is downloaded.
//! Desktop only; Android and iOS use `stt_unavailable.rs`.

use std::{
    fs,
    path::Path,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
};

use candle_core::{Device, IndexOp, Tensor};
use candle_transformers::models::whisper::{self as m, audio::pcm_to_mel, quantized_model::Whisper, Config};
use candle_transformers::quantized_var_builder::VarBuilder;
use serde::{Deserialize, Serialize};
use tauri::{
    ipc::{Channel, InvokeBody, Request},
    AppHandle, Manager, State,
};
use tokenizers::Tokenizer;

use crate::llm::{ensure_model_file, LoadProgress, ModelSpec};

/// Whisper wants 16 kHz audio.
const SAMPLE_RATE: usize = 16_000;
/// A spoken command is short. Longer clips are refused rather than tying up the CPU.
const MAX_SECONDS: usize = 30;
/// Mel filter banks (from the Whisper reference implementation, via candle): 80 bins for the tiny and
/// distil-medium models, 128 for the large-v3 family.
const MEL_FILTERS_80: &[u8] = include_bytes!("melfilters.bytes");
const MEL_FILTERS_128: &[u8] = include_bytes!("melfilters128.bytes");

/// The three files that make up one speech model.
#[derive(Deserialize)]
pub struct SttSpec {
    id: String,
    model: ModelSpec,
    config: ModelSpec,
    tokenizer: ModelSpec,
}

struct Engine {
    model: Whisper,
    config: Config,
    tokenizer: Tokenizer,
    mel_filters: Vec<f32>,
    device: Device,
    /// What the decoder is fed before it writes: start, then (for multilingual models) English and
    /// transcribe, then no timestamps.
    prompt: Vec<u32>,
    eot: u32,
    /// Added to the model's scores: minus infinity for tokens that must not be written (timestamps, symbols).
    suppress: Vec<f32>,
}

struct Loaded {
    id: String,
    engine: Arc<Mutex<Engine>>,
}

#[derive(Default)]
pub struct SttState {
    loaded: Mutex<Option<Loaded>>,
    abort: AtomicBool,
    busy: Arc<AtomicBool>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SttInfo {
    available: bool,
}

#[tauri::command]
pub fn stt_info() -> SttInfo {
    SttInfo { available: true }
}

/// Speech models live apart from the language models, which `llm_delete_models` clears.
fn stt_dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("No place to store the voice model: {e}"))?
        .join("stt-models");
    fs::create_dir_all(&dir).map_err(|e| format!("Could not create the voice model folder: {e}"))?;
    Ok(dir)
}

fn safe_file_name(name: &str) -> Result<&str, String> {
    let ok = !name.is_empty()
        && (name.ends_with(".gguf") || name.ends_with(".json"))
        && !name.contains(['/', '\\'])
        && !name.contains("..");
    if ok {
        Ok(name)
    } else {
        Err("Invalid voice model file name.".into())
    }
}

fn token_id(tokenizer: &Tokenizer, token: &str) -> Result<u32, String> {
    tokenizer.token_to_id(token).ok_or_else(|| format!("The voice model is missing the {token} token."))
}

fn mel_filters(bins: usize) -> Result<Vec<f32>, String> {
    let bytes = match bins {
        80 => MEL_FILTERS_80,
        128 => MEL_FILTERS_128,
        other => return Err(format!("This voice model uses {other} mel bins, which this app can't read yet.")),
    };
    Ok(bytes.chunks_exact(4).map(|b| f32::from_le_bytes([b[0], b[1], b[2], b[3]])).collect())
}

/// The tokens the decoder starts from. English-only models (tiny.en, distil-medium.en) take start and
/// "no timestamps"; multilingual ones (large-v3) are told the language and the task first, otherwise they
/// guess the language from the sound and may answer in another one.
fn prompt_tokens(sot: u32, english: Option<u32>, transcribe: Option<u32>, no_timestamps: u32) -> Vec<u32> {
    match (english, transcribe) {
        (Some(en), Some(task)) => vec![sot, en, task, no_timestamps],
        _ => vec![sot, no_timestamps],
    }
}

fn build_engine(model: &Path, config: &Path, tokenizer: &Path) -> Result<Engine, String> {
    let device = Device::Cpu;
    let config: Config = serde_json::from_slice(&fs::read(config).map_err(|e| e.to_string())?)
        .map_err(|e| format!("The voice model settings could not be read: {e}"))?;
    let tokenizer = Tokenizer::from_file(tokenizer).map_err(|e| format!("The voice model vocabulary could not be read: {e}"))?;
    let vb = VarBuilder::from_gguf(model, &device).map_err(|e| format!("The voice model could not be loaded: {e}"))?;
    let whisper = Whisper::load(&vb, config.clone()).map_err(|e| format!("The voice model could not be loaded: {e}"))?;

    let sot = token_id(&tokenizer, m::SOT_TOKEN)?;
    let eot = token_id(&tokenizer, m::EOT_TOKEN)?;
    let no_timestamps = token_id(&tokenizer, m::NO_TIMESTAMPS_TOKEN)?;
    let prompt = prompt_tokens(sot, tokenizer.token_to_id("<|en|>"), tokenizer.token_to_id(m::TRANSCRIBE_TOKEN), no_timestamps);
    // Every control token (start, languages, tasks, timestamps) sits above the end-of-text token; words never do.
    let suppress = (0..config.vocab_size as u32)
        .map(|i| if config.suppress_tokens.contains(&i) || i > eot { f32::NEG_INFINITY } else { 0.0 })
        .collect();
    let mel_filters = mel_filters(config.num_mel_bins)?;
    Ok(Engine { model: whisper, config, tokenizer, mel_filters, device, prompt, eot, suppress })
}

#[tauri::command]
pub async fn stt_load(
    app: AppHandle,
    state: State<'_, SttState>,
    spec: SttSpec,
    on_progress: Channel<LoadProgress>,
) -> Result<(), String> {
    state.abort.store(false, Ordering::SeqCst);
    if state.loaded.lock().map_err(|_| "state poisoned")?.as_ref().is_some_and(|l| l.id == spec.id) {
        return Ok(());
    }
    state.loaded.lock().map_err(|_| "state poisoned")?.take();

    let dir = stt_dir(&app)?;
    let files = [&spec.model, &spec.config, &spec.tokenizer];
    let paths: Vec<_> = files.iter().map(|f| safe_file_name(&f.file_name).map(|n| dir.join(n))).collect::<Result<_, _>>()?;
    let total: u64 = files.iter().map(|f| f.size_bytes).sum::<u64>().max(1);

    let mut done = 0u64;
    for (file, path) in files.iter().zip(&paths) {
        let channel = on_progress.clone();
        let (before, size) = (done, file.size_bytes);
        let report = move |p: f32, text: &str| {
            let overall = 0.95 * (before as f32 + p * size as f32) / total as f32;
            let _ = channel.send(LoadProgress { progress: overall, text: text.to_string() });
        };
        ensure_model_file(file, path, &state.abort, &report).await?;
        done += file.size_bytes;
    }

    let _ = on_progress.send(LoadProgress { progress: 0.97, text: "Loading the voice model".into() });
    let id = spec.id.clone();
    let engine = tauri::async_runtime::spawn_blocking(move || build_engine(&paths[0], &paths[1], &paths[2]))
        .await
        .map_err(|e| format!("Loading was interrupted: {e}"))??;

    *state.loaded.lock().map_err(|_| "state poisoned")? = Some(Loaded { id, engine: Arc::new(Mutex::new(engine)) });
    let _ = on_progress.send(LoadProgress { progress: 1.0, text: "Ready".into() });
    Ok(())
}

/// Little-endian 16-bit PCM bytes to floats in -1..1.
pub(crate) fn pcm16_to_f32(bytes: &[u8]) -> Vec<f32> {
    bytes.chunks_exact(2).map(|b| i16::from_le_bytes([b[0], b[1]]) as f32 / 32768.0).collect()
}

/// Removes Whisper's markers for silence and sound effects ("[BLANK_AUDIO]", "(music)") and tidies spaces.
pub(crate) fn clean_transcript(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut depth = 0u32;
    for c in raw.chars() {
        match c {
            '[' | '(' => depth += 1,
            ']' | ')' if depth > 0 => depth -= 1,
            _ if depth == 0 => out.push(c),
            _ => {}
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Loudness below this is treated as silence: the model tends to invent words ("Thank you.") for quiet audio.
const SILENCE_RMS: f32 = 0.003;

fn rms(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }
    (samples.iter().map(|s| s * s).sum::<f32>() / samples.len() as f32).sqrt()
}

/// The audio window to analyse for a clip of `len` samples: the clip plus two seconds of margin, rounded up
/// to whole seconds, at least 5 and at most 30 seconds.
pub(crate) fn window_samples(len: usize) -> usize {
    let seconds = (len + 2 * SAMPLE_RATE).div_ceil(SAMPLE_RATE).clamp(5, MAX_SECONDS);
    seconds * SAMPLE_RATE
}

/// Whisper sometimes loops, saying the same phrase again and again. When the newest tokens repeat the ones
/// just before them, drops the repeat and returns true so decoding can stop.
pub(crate) fn trim_repeat(tokens: &mut Vec<u32>, first: usize) -> bool {
    let spoken = tokens.len().saturating_sub(first);
    for k in 3..=spoken / 2 {
        let end = tokens.len();
        if tokens[end - k..] == tokens[end - 2 * k..end - k] {
            tokens.truncate(end - k);
            return true;
        }
    }
    false
}

/// Greedy decoding of one clip of up to 30 seconds, without timestamps.
fn transcribe_samples(engine: &mut Engine, samples: &[f32]) -> Result<String, String> {
    if rms(samples) < SILENCE_RMS {
        return Ok(String::new());
    }
    let err = |what: &str, e: candle_core::Error| format!("{what}: {e}");
    // Whisper is trained on 30-second windows, but a short phrase does not need one: a window just longer
    // than the clip is far faster (the work grows with the window) and reads the same words.
    let mut padded = samples.to_vec();
    padded.resize(window_samples(samples.len()), 0.0);
    let mel = pcm_to_mel(&engine.config, &padded, &engine.mel_filters);
    let bins = engine.config.num_mel_bins;
    let frames = mel.len() / bins;
    let mel = Tensor::from_vec(mel, (1, bins, frames), &engine.device)
        .and_then(|t| t.narrow(2, 0, (window_samples(samples.len()) / m::HOP_LENGTH).min(frames)))
        .map_err(|e| err("Could not read the speech", e))?;

    engine.model.reset_kv_cache();
    let features = engine.model.encoder.forward(&mel, true).map_err(|e| err("Could not read the speech", e))?;

    let mut tokens = engine.prompt.clone();
    let first = tokens.len();
    // Speech is a few words a second; a cap keeps a confused model from running on.
    let seconds = samples.len() / SAMPLE_RATE + 1;
    let max_new = (seconds * 8 + 16).min(engine.config.max_target_positions / 2);
    for step in 0..max_new {
        let input = Tensor::new(tokens.as_slice(), &engine.device)
            .and_then(|t| t.unsqueeze(0))
            .map_err(|e| err("Could not read the speech", e))?;
        let next = (|| -> candle_core::Result<u32> {
            let ys = engine.model.decoder.forward(&input, &features, step == 0)?;
            let (_, seq_len, _) = ys.dims3()?;
            let logits = engine.model.decoder.final_linear(&ys.i((..1, seq_len - 1..))?)?.i(0)?.i(0)?;
            let mut scores = logits.to_vec1::<f32>()?;
            for (score, penalty) in scores.iter_mut().zip(&engine.suppress) {
                *score += penalty;
            }
            if step == 0 {
                // Do not start with nothing or with a bare space.
                scores[engine.eot as usize] = f32::NEG_INFINITY;
                if let Some(space) = scores.get_mut(220) {
                    *space = f32::NEG_INFINITY;
                }
            }
            let (best, _) = scores.iter().enumerate().fold((0usize, f32::NEG_INFINITY), |a, (i, &v)| if v > a.1 { (i, v) } else { a });
            Ok(best as u32)
        })()
        .map_err(|e| err("Could not read the speech", e))?;
        if next == engine.eot {
            break;
        }
        tokens.push(next);
        if trim_repeat(&mut tokens, first) {
            break;
        }
    }
    let text = engine.tokenizer.decode(&tokens[first..], true).map_err(|e| format!("Could not write out the speech: {e}"))?;
    Ok(clean_transcript(&text))
}

/// Desktop sends the audio as the raw request body (16 kHz, mono, 16-bit little-endian). Nothing is stored.
#[tauri::command]
pub async fn stt_transcribe(state: State<'_, SttState>, request: Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected raw audio.".into());
    };
    transcribe_pcm(&state, bytes).await
}

/// Android's webview cannot carry a raw body through the command bridge (it falls back to JSON), so
/// the same audio arrives as base64 text there.
#[tauri::command]
pub async fn stt_transcribe_b64(state: State<'_, SttState>, audio: String) -> Result<String, String> {
    let bytes = decode_base64(&audio).ok_or("The audio could not be read.")?;
    transcribe_pcm(&state, &bytes).await
}

/// Standard base64 (RFC 4648), padding optional. Small enough to write here rather than add a crate.
fn decode_base64(text: &str) -> Option<Vec<u8>> {
    let mut out = Vec::with_capacity(text.len() / 4 * 3);
    let (mut buf, mut bits) = (0u32, 0u32);
    for c in text.bytes() {
        let v = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            b'=' | b'\n' | b'\r' | b' ' => continue,
            _ => return None,
        };
        buf = (buf << 6) | u32::from(v);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((buf >> bits) as u8);
            buf &= (1 << bits) - 1;
        }
    }
    Some(out)
}

async fn transcribe_pcm(state: &SttState, bytes: &[u8]) -> Result<String, String> {
    if bytes.len() < 2 * SAMPLE_RATE / 4 {
        return Ok(String::new()); // under a quarter of a second: nothing was said
    }
    if bytes.len() > 2 * SAMPLE_RATE * MAX_SECONDS {
        return Err(format!("That was longer than {MAX_SECONDS} seconds. Try a shorter message."));
    }
    let samples = pcm16_to_f32(bytes);
    let engine = state
        .loaded
        .lock()
        .map_err(|_| "state poisoned")?
        .as_ref()
        .map(|l| l.engine.clone())
        .ok_or("The voice model isn't loaded.")?;
    if state.busy.swap(true, Ordering::SeqCst) {
        return Err("Already listening to something else.".into());
    }
    let busy = state.busy.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        let mut engine = engine.lock().map_err(|_| "The voice model is busy.".to_string())?;
        transcribe_samples(&mut engine, &samples)
    })
    .await;
    busy.store(false, Ordering::SeqCst);
    result.map_err(|e| format!("Listening was interrupted: {e}"))?
}

#[tauri::command]
pub fn stt_unload(state: State<'_, SttState>) -> Result<(), String> {
    state.loaded.lock().map_err(|_| "state poisoned")?.take();
    Ok(())
}

#[tauri::command]
pub fn stt_delete_models(app: AppHandle, state: State<'_, SttState>) -> Result<u64, String> {
    state.loaded.lock().map_err(|_| "state poisoned")?.take();
    let mut freed = 0u64;
    for entry in fs::read_dir(stt_dir(&app)?).map_err(|e| e.to_string())?.flatten() {
        freed += entry.metadata().map(|m| m.len()).unwrap_or(0);
        let _ = fs::remove_file(entry.path());
    }
    Ok(freed)
}

#[cfg(test)]
mod tests {
    #[test]
    fn picks_the_mel_bank_by_bins() {
        assert_eq!(mel_filters(80).unwrap().len(), 80 * (m::N_FFT / 2 + 1));
        assert_eq!(mel_filters(128).unwrap().len(), 128 * (m::N_FFT / 2 + 1));
        assert!(mel_filters(64).is_err());
    }

    #[test]
    fn multilingual_models_are_told_english_and_the_task() {
        assert_eq!(prompt_tokens(10, None, None, 30), vec![10, 30]);
        assert_eq!(prompt_tokens(10, Some(11), Some(12), 30), vec![10, 11, 12, 30]);
        // Only one of the two is not enough to be a multilingual prompt.
        assert_eq!(prompt_tokens(10, Some(11), None, 30), vec![10, 30]);
    }

    #[test]
    fn decodes_base64() {
        assert_eq!(decode_base64("aGVsbG8=").unwrap(), b"hello");
        assert_eq!(decode_base64("aGVsbG8").unwrap(), b"hello");
        assert_eq!(decode_base64("AAECAwQ=").unwrap(), vec![0, 1, 2, 3, 4]);
        assert_eq!(decode_base64("").unwrap(), Vec::<u8>::new());
        assert!(decode_base64("a$b").is_none());
    }

    use super::*;

    #[test]
    fn file_names_cannot_leave_the_folder() {
        assert!(safe_file_name("model-tiny-en-q80.gguf").is_ok());
        assert!(safe_file_name("config-tiny-en.json").is_ok());
        for bad in ["", "model.bin", "../x.gguf", "a/b.json", "a\\b.gguf"] {
            assert!(safe_file_name(bad).is_err(), "{bad} should be refused");
        }
    }

    #[test]
    fn reads_little_endian_samples() {
        let bytes = [0x00, 0x00, 0x00, 0x40, 0x00, 0xC0, 0xFF, 0x7F];
        let s = pcm16_to_f32(&bytes);
        assert_eq!(s, vec![0.0, 0.5, -0.5, 32767.0 / 32768.0]);
        assert_eq!(pcm16_to_f32(&[1]).len(), 0, "a stray byte is ignored");
    }

    #[test]
    fn strips_markers_and_spaces() {
        assert_eq!(clean_transcript(" [BLANK_AUDIO] "), "");
        assert_eq!(clean_transcript("(music) Create a   goal [noise] to learn guitar."), "Create a goal to learn guitar.");
        assert_eq!(clean_transcript("plain words"), "plain words");
    }

    #[test]
    fn the_window_fits_the_clip() {
        assert_eq!(window_samples(0), 5 * SAMPLE_RATE);
        assert_eq!(window_samples(3 * SAMPLE_RATE), 5 * SAMPLE_RATE);
        assert_eq!(window_samples(6 * SAMPLE_RATE + 1), 9 * SAMPLE_RATE);
        assert_eq!(window_samples(29 * SAMPLE_RATE + 5), 30 * SAMPLE_RATE);
        assert_eq!(window_samples(3 * SAMPLE_RATE + 1), 6 * SAMPLE_RATE);
        assert_eq!(window_samples(40 * SAMPLE_RATE), 30 * SAMPLE_RATE);
    }

    #[test]
    fn a_looping_phrase_is_cut_after_its_first_time() {
        let mut t = vec![1, 2, 10, 11, 12, 13, 10, 11, 12, 13];
        assert!(trim_repeat(&mut t, 2));
        assert_eq!(t, vec![1, 2, 10, 11, 12, 13]);
        let mut fine = vec![1, 2, 10, 11, 12, 13, 14, 10, 11];
        assert!(!trim_repeat(&mut fine, 2));
        let mut short = vec![1, 2, 5, 5, 5];
        assert!(!trim_repeat(&mut short, 2), "very short repeats (\"no, no, no\") are left alone");
    }

    #[test]
    fn silence_is_not_sent_to_the_model() {
        assert!(rms(&[0.0; 1000]) < SILENCE_RMS);
        assert!(rms(&[0.3; 1000]) > SILENCE_RMS);
    }

    /// The sample bytes of a WAV file: the body of its "data" chunk (other chunks, like macOS's filler, are skipped).
    fn wav_data(bytes: &[u8]) -> &[u8] {
        let mut at = 12;
        while at + 8 <= bytes.len() {
            let size = u32::from_le_bytes([bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]]) as usize;
            if &bytes[at..at + 4] == b"data" {
                return &bytes[at + 8..(at + 8 + size).min(bytes.len())];
            }
            at += 8 + size + (size & 1);
        }
        panic!("no data chunk");
    }

    #[test]
    fn finds_the_data_chunk_after_a_filler_chunk() {
        let mut wav = b"RIFF\0\0\0\0WAVEfmt ".to_vec();
        wav.extend_from_slice(&[16, 0, 0, 0, 1, 0, 1, 0, 0x80, 0x3e, 0, 0, 0, 0x7d, 0, 0, 2, 0, 16, 0]);
        wav.extend_from_slice(b"FLLR\x02\0\0\0ab");
        wav.extend_from_slice(b"data\x04\0\0\0\x01\0\x02\0");
        assert_eq!(wav_data(&wav), &[1, 0, 2, 0]);
    }

    /// Reads a 16 kHz mono 16-bit WAV, runs the real model and checks the words.
    /// Other models: `PULSE_STT_MODEL_FILE`, `PULSE_STT_CONFIG_FILE`, `PULSE_STT_TOKENIZER_FILE` name the files in the folder.
    /// `PULSE_STT_DIR=<folder with the three files> PULSE_STT_WAV=<x.wav> PULSE_STT_EXPECT="create a goal" cargo test --release --lib stt::tests::real_model -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn real_model() {
        let dir = std::path::PathBuf::from(std::env::var("PULSE_STT_DIR").expect("PULSE_STT_DIR"));
        let wav = std::env::var("PULSE_STT_WAV").expect("PULSE_STT_WAV");
        let expect = std::env::var("PULSE_STT_EXPECT").unwrap_or_default().to_lowercase();
        let samples = pcm16_to_f32(wav_data(&fs::read(&wav).unwrap()));
        let name = |var: &str, default: &str| dir.join(std::env::var(var).unwrap_or_else(|_| default.to_string()));
        let mut engine = build_engine(
            &name("PULSE_STT_MODEL_FILE", "model-tiny-en-q80.gguf"),
            &name("PULSE_STT_CONFIG_FILE", "config-tiny-en.json"),
            &name("PULSE_STT_TOKENIZER_FILE", "tokenizer-tiny-en.json"),
        )
        .unwrap();
        let started = std::time::Instant::now();
        let text = transcribe_samples(&mut engine, &samples).unwrap();
        println!("heard in {:?}: {text}", started.elapsed());
        let heard = text.to_lowercase();
        for word in expect.split_whitespace() {
            assert!(heard.contains(word), "expected '{word}' in '{heard}'");
        }
    }
}
