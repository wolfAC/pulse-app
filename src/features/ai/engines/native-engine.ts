import { LLM_MODELS } from "../constants";
import type { LLMChatOptions, LLMEngine, LLMLoadProgress, LLMMessage, LLMStats } from "../types";

type ChatEvent =
  | { kind: "token"; text: string }
  | ({ kind: "stats" } & { promptTokensPerSec: number; generationTokensPerSec: number });

export interface NativeDeviceInfo {
  backend: "metal" | "cpu";
  cpuCores: number;
  os: string;
  arch: string;
}

/** What the Rust side reports about this device, or null when the native engine is not available. */
export async function nativeDeviceInfo(): Promise<NativeDeviceInfo | null> {
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<NativeDeviceInfo>("llm_device_info");
  } catch {
    return null;
  }
}

/** Frees the space used by downloaded models, keeping `keepFile` if given. Returns the bytes freed. */
export async function deleteNativeModels(keepFile?: string): Promise<number> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<number>("llm_delete_models", { keepFile: keepFile ?? null });
}

/** The catalog entry whose WebLLM id (either build) matches `modelId`. */
function findModel(modelId: string) {
  return LLM_MODELS.find((m) => m.id === modelId || m.f32Id === modelId);
}

/** LLMEngine backed by llama.cpp running inside the Tauri app (see src-tauri/src/llm.rs). */
export class NativeEngine implements LLMEngine {
  readonly kind = "native" as const;

  private loadedId: string | null = null;

  async load(modelId: string, onProgress?: (progress: LLMLoadProgress) => void): Promise<void> {
    const model = findModel(modelId);
    if (!model) throw new Error("This model is not available for the native engine.");
    if (this.loadedId === model.id) return;

    const { invoke, Channel } = await import("@tauri-apps/api/core");
    const channel = new Channel<LLMLoadProgress>();
    channel.onmessage = (p) => onProgress?.({ progress: p.progress, text: p.text });
    await invoke("llm_load", {
      spec: {
        id: model.id,
        url: model.gguf.url,
        fileName: model.gguf.fileName,
        sha256: model.gguf.sha256,
        sizeBytes: model.gguf.sizeBytes,
      },
      onProgress: channel,
    });
    this.loadedId = model.id;
  }

  async *chat(
    messages: LLMMessage[],
    options: LLMChatOptions = {},
  ): AsyncGenerator<string, void, void> {
    if (!this.loadedId) throw new Error("The model is not loaded.");
    const { invoke, Channel } = await import("@tauri-apps/api/core");

    // Tokens arrive on a channel while the command runs; hand them to the consumer in order.
    const queue: string[] = [];
    let stats: LLMStats | null = null;
    let finished = false;
    let failure: unknown = null;
    let wake: (() => void) | null = null;
    const notify = () => {
      wake?.();
      wake = null;
    };

    const channel = new Channel<ChatEvent>();
    channel.onmessage = (event) => {
      if (event.kind === "token") queue.push(event.text);
      else {
        stats = {
          promptTokensPerSec: event.promptTokensPerSec,
          generationTokensPerSec: event.generationTokensPerSec,
        };
      }
      notify();
    };

    const run = invoke("llm_chat", {
      messages,
      options: { temperature: options.temperature ?? 0.2, maxTokens: options.maxTokens ?? 256, grammar: options.grammar ?? null },
      onEvent: channel,
    }).then(
      () => {
        finished = true;
        notify();
      },
      (error: unknown) => {
        failure = error;
        finished = true;
        notify();
      },
    );

    while (true) {
      const next = queue.shift();
      if (next !== undefined) {
        yield next;
        continue;
      }
      if (finished) break;
      await new Promise<void>((resolve) => {
        wake = resolve;
      });
    }
    await run;
    if (failure) throw new Error(typeof failure === "string" ? failure : "The on-device model failed.");
    if (stats) options.onStats?.(stats);
  }

  abort(): void {
    void import("@tauri-apps/api/core").then(({ invoke }) => invoke("llm_abort")).catch(() => undefined);
  }

  async unload(): Promise<void> {
    this.loadedId = null;
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("llm_unload");
  }
}
