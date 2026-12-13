export type LLMRole = "system" | "user" | "assistant";

export interface LLMMessage {
  role: LLMRole;
  content: string;
}

export interface LLMLoadProgress {
  /** 0 to 1 */
  progress: number;
  text: string;
}

/** Speed figures an engine reports after a reply (used by the device benchmark). */
export interface LLMStats {
  promptTokensPerSec: number;
  generationTokensPerSec: number;
}

export interface LLMChatOptions {
  temperature?: number;
  maxTokens?: number;
  /**
   * Makes the reply follow a shape, so a small model cannot wander off. WebLLM reads `jsonSchema`
   * (a JSON Schema as a string); llama.cpp reads `grammar` (GBNF text). An engine ignores the one it
   * does not understand, and callers must still parse the reply strictly.
   */
  jsonSchema?: string;
  grammar?: string;
  /** Called once when the reply finishes, if the engine can measure its speed. */
  onStats?: (stats: LLMStats) => void;
}

/** Which runtime executes the model: WebLLM in a web worker, or llama.cpp inside the Tauri app. */
export type LLMEngineKind = "webllm" | "native";

export interface LLMEngine {
  readonly kind: LLMEngineKind;
  /** Loads (downloading if needed) a model. Resolves when it is ready to chat. */
  load(modelId: string, onProgress?: (progress: LLMLoadProgress) => void): Promise<void>;
  /** Streams the reply as text deltas. */
  chat(messages: LLMMessage[], options?: LLMChatOptions): AsyncGenerator<string, void, void>;
  /** Stops the current generation, if any. */
  abort(): void;
  /** Frees the model and the worker. */
  unload(): Promise<void>;
}

export type EngineSupport =
  | { supported: true; engine: LLMEngineKind }
  | { supported: false; reason: string };

export type LLMStatus = "idle" | "unsupported" | "loading" | "ready" | "generating" | "error";

/** Where the native (llama.cpp) engine downloads this model from. */
export interface GGUFSource {
  url: string;
  fileName: string;
  /** SHA-256 of the file, checked after download. */
  sha256: string;
  sizeBytes: number;
}

export interface LLMModelOption {
  /** Model id for GPUs with the `shader-f16` feature (smaller and faster). */
  id: string;
  /** Model id for GPUs without `shader-f16`. */
  f32Id: string;
  label: string;
  /** Parameters in billions; used to project speed from a benchmark of another model. */
  paramsB: number;
  /** Per-model speed calibration against the pure size ratio (1 until measured on real devices). */
  speedFactor: number;
  /** Approximate download size in MB. */
  downloadMB: number;
  /** Approximate GPU memory needed in MB (from the WebLLM model record). */
  vramMB: number;
  /** GPU memory needed by the f32 build. */
  vramF32MB: number;
  note: string;
  /** Same model as a GGUF file for the native engine (Tauri apps). */
  gguf: GGUFSource;
}

/** Domains the assistant can answer about. Each maps to a slice of `AnalyticsResult`. */
export type AIDomain = "finance" | "health" | "performance";

export const AI_DOMAINS: readonly AIDomain[] = ["finance", "health", "performance"];

/** What a question is asking for; decides whether the model may answer at all. */
export type AIIntent =
  | "own_data"
  | "financial_advice"
  | "medical_advice"
  | "live_facts"
  | "off_topic";

export interface IntentResult {
  intent: AIIntent;
  /** Canned reply used instead of calling the model, when the intent is refused. */
  reply: string | null;
}

export interface GpuSignals {
  available: boolean;
  shaderF16: boolean;
  maxBufferBytes: number | null;
  maxStorageBindingBytes: number | null;
  vendor: string | null;
  architecture: string | null;
}

/** What the device reports about itself. Browsers expose little, so every field may be unknown. */
export interface DeviceSignals {
  isMobile: boolean;
  /** `navigator.deviceMemory`: Chromium only, rounded and capped at 8. */
  deviceMemoryGB: number | null;
  cpuCores: number | null;
  gpu: GpuSignals;
  storageFreeMB: number | null;
  effectiveType: string | null;
  saveData: boolean;
  batteryLevel: number | null;
  charging: boolean | null;
}

/** Result of the quick speed check, saved in device prefs. */
export interface BenchmarkResult {
  modelId: string;
  paramsB: number;
  promptTokensPerSec: number;
  generationTokensPerSec: number;
  loadMs: number;
  measuredAt: number;
  engine: LLMEngineKind;
}

export type FitLabel = "recommended" | "works_slow" | "not_recommended" | "untested" | "unavailable";

export interface TimeEstimate {
  /** [low, high] seconds until the first words appear. */
  firstWordSec: [number, number];
  /** [low, high] seconds for a typical complete answer. */
  totalSec: [number, number];
  /** True when measured on this very model, false when projected from another one. */
  measured: boolean;
}

export interface ModelRecommendation {
  model: LLMModelOption;
  /** The id to load on this device (f16 or f32 build). */
  modelId: string;
  label: FitLabel;
  reasons: string[];
  estimate: TimeEstimate | null;
}
