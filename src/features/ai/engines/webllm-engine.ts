import type { WebWorkerMLCEngine } from "@mlc-ai/web-llm";
import type { LLMChatOptions, LLMEngine, LLMLoadProgress, LLMMessage } from "../types";

/** LLMEngine backed by WebLLM (WebGPU) running inside a Web Worker. */
export class WebLLMEngine implements LLMEngine {
  readonly kind = "webllm" as const;

  private engine: WebWorkerMLCEngine | null = null;
  private worker: Worker | null = null;
  private modelId: string | null = null;

  async load(modelId: string, onProgress?: (progress: LLMLoadProgress) => void): Promise<void> {
    if (this.engine && this.modelId === modelId) return;
    await this.unload();

    // Dynamic import keeps the large WebLLM bundle out of every other route.
    const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
    const worker = new Worker(new URL("../workers/llm.worker.ts", import.meta.url), {
      type: "module",
    });
    try {
      this.engine = await CreateWebWorkerMLCEngine(worker, modelId, {
        initProgressCallback: (report) =>
          onProgress?.({ progress: report.progress, text: report.text }),
      });
      this.worker = worker;
      this.modelId = modelId;
    } catch (error) {
      worker.terminate();
      this.engine = null;
      this.worker = null;
      this.modelId = null;
      throw error;
    }
  }

  async *chat(
    messages: LLMMessage[],
    options: LLMChatOptions = {},
  ): AsyncGenerator<string, void, void> {
    const engine = this.engine;
    if (!engine) throw new Error("The model is not loaded.");

    const stream = await engine.chat.completions.create({
      messages,
      stream: true,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 256,
      stream_options: { include_usage: true },
      ...(options.jsonSchema ? { response_format: { type: "json_object" as const, schema: options.jsonSchema } } : {}),
    });
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) yield delta;
      // With include_usage, the last chunk carries WebLLM's measured speeds.
      const extra = chunk.usage?.extra;
      if (extra) {
        options.onStats?.({
          promptTokensPerSec: extra.prefill_tokens_per_s,
          generationTokensPerSec: extra.decode_tokens_per_s,
        });
      }
    }
  }

  abort(): void {
    this.engine?.interruptGenerate();
  }

  async unload(): Promise<void> {
    const engine = this.engine;
    const worker = this.worker;
    this.engine = null;
    this.worker = null;
    this.modelId = null;
    try {
      await engine?.unload();
    } finally {
      worker?.terminate();
    }
  }
}
