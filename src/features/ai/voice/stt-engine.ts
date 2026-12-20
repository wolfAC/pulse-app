import type { LLMLoadProgress } from "../types";
import { STT_MODELS, STT_TEST_ENGINE_KEY, type SttFile, type SttModelOption } from "../constants";

/** Speech to text on this device. The audio goes in as 16 kHz mono 16-bit samples and only text comes back. */
export interface SttEngine {
  /** Where it runs: the app's native code or a browser worker. Test engines leave it out. */
  readonly kind?: "native" | "web";
  load(model: SttModelOption, onProgress?: (progress: LLMLoadProgress) => void): Promise<void>;
  transcribe(pcm: Int16Array): Promise<string>;
  unload(): Promise<void>;
}

const wire = (f: SttFile) => ({ id: f.fileName, url: f.url, fileName: f.fileName, sha256: f.sha256, sizeBytes: f.sizeBytes });

class NativeSttEngine implements SttEngine {
  readonly kind = "native" as const;
  private loadedId: string | null = null;

  async load(model: SttModelOption, onProgress?: (progress: LLMLoadProgress) => void): Promise<void> {
    if (this.loadedId === model.id) return;
    if (!model.model || !model.config || !model.tokenizer) throw new Error("This voice model only runs in a browser. Choose another.");
    const { invoke, Channel } = await import("@tauri-apps/api/core");
    const channel = new Channel<LLMLoadProgress>();
    channel.onmessage = (p) => onProgress?.({ progress: p.progress, text: p.text });
    await invoke("stt_load", {
      spec: { id: model.id, model: wire(model.model), config: wire(model.config), tokenizer: wire(model.tokenizer) },
      onProgress: channel,
    });
    this.loadedId = model.id;
  }

  async transcribe(pcm: Int16Array): Promise<string> {
    const { invoke } = await import("@tauri-apps/api/core");
    const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    // Desktop sends the samples as raw bytes. Android's webview cannot carry a raw body through the
    // command bridge (it falls back to JSON, which the command would reject), so there they go as base64.
    if (isAndroid()) return invoke<string>("stt_transcribe_b64", { audio: toBase64(bytes) });
    return invoke<string>("stt_transcribe", bytes);
  }

  async unload(): Promise<void> {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("stt_unload");
    this.loadedId = null;
  }
}

const isAndroid = () => typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);

/** Base64 of the bytes, built in slices so a long clip does not overflow the call stack. */
export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** A test can inject an engine, or set the key to null to say "no engine here". Absent means use the real one. */
function testEngine(): { engine: SttEngine | null } | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  if (!(STT_TEST_ENGINE_KEY in w)) return null;
  const factory = w[STT_TEST_ENGINE_KEY];
  return { engine: typeof factory === "function" ? (factory as () => SttEngine)() : null };
}

let shared: SttEngine | null = null;

/** Browsers that can record and run WebAssembly in a worker can run the speech model themselves. */
const canListenInBrowser = () =>
  typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

/**
 * The speech engine for this runtime, or null when there is none. The desktop and Android apps use their
 * native one; a plain browser runs Whisper in a worker (the app builds leave that code out); iOS keeps
 * typing. E2E tests may inject one through `window[STT_TEST_ENGINE_KEY]`, or null for none.
 */
export async function getSttEngine(): Promise<SttEngine | null> {
  if (shared) return shared;
  const fake = testEngine();
  if (fake) return (shared = fake.engine);
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    const info = await invoke<{ available: boolean }>("stt_info");
    if (!info.available) return null;
    return (shared = new NativeSttEngine());
  } catch {
    // Not inside the app: a browser.
  }
  if (process.env.NEXT_PUBLIC_TARGET !== "tauri" && canListenInBrowser()) {
    const { WebSttEngine } = await import("./web-stt-engine");
    return (shared = new WebSttEngine());
  }
  return null;
}

/** Frees the space used by downloaded voice models. Returns the bytes freed. */
export async function deleteSttModels(): Promise<number> {
  const engine = shared;
  shared = null;
  if (engine?.kind === "web" || (!engine && typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window))) {
    if (process.env.NEXT_PUBLIC_TARGET === "tauri") return 0;
    const { deleteWebSttModels } = await import("./web-stt-engine");
    return deleteWebSttModels();
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<number>("stt_delete_models");
  } catch {
    return 0;
  }
}

export const defaultSttModel = (): SttModelOption => STT_MODELS[0];
