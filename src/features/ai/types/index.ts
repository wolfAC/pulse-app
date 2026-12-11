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

export interface LLMChatOptions {
  temperature?: number;
  maxTokens?: number;
}

/** Which runtime executes the model. Only "webllm" exists today; "native" is the Tauri Rust engine (later phase). */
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

export interface LLMModelOption {
  id: string;
  label: string;
  /** Approximate download size in MB. */
  downloadMB: number;
  /** Approximate GPU memory needed in MB (from the WebLLM model record). */
  vramMB: number;
  note: string;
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
