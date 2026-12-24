import type { SttModelOption } from "../constants";
import type { LLMLoadProgress } from "../types";
import type { SttReply, SttRequest } from "../workers/stt.worker";
import type { SttEngine } from "./stt-engine";

/** Whisper marks silence and noise in brackets ("[BLANK_AUDIO]", "(wind blowing)"); none of that is speech. */
export function cleanWebTranscript(text: string): string {
  return text
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Speech to text in a browser: Whisper (ONNX, 8-bit) running in a web worker through transformers.js.
 * The first load downloads the model from Hugging Face and the browser keeps it; the audio never leaves the page.
 */
export class WebSttEngine implements SttEngine {
  readonly kind = "web" as const;

  private worker: Worker | null = null;
  private loadedId: string | null = null;
  private nextId = 1;
  private pending = new Map<number, { resolve: (text: string) => void; reject: (error: Error) => void }>();
  private loading: { resolve: () => void; reject: (error: Error) => void; onProgress?: (p: LLMLoadProgress) => void } | null = null;

  private send(request: SttRequest, transfer: Transferable[] = []) {
    this.worker?.postMessage(request, transfer);
  }

  private onReply = (event: MessageEvent<SttReply>) => {
    const reply = event.data;
    if (reply.type === "progress") {
      this.loading?.onProgress?.({ progress: reply.progress, text: reply.text });
    } else if (reply.type === "loaded") {
      this.loading?.resolve();
      this.loading = null;
    } else if (reply.type === "text") {
      this.pending.get(reply.id)?.resolve(cleanWebTranscript(reply.text));
      this.pending.delete(reply.id);
    } else if (reply.type === "error") {
      const error = new Error(reply.message);
      if (reply.id !== undefined) {
        this.pending.get(reply.id)?.reject(error);
        this.pending.delete(reply.id);
      } else {
        this.loading?.reject(error);
        this.loading = null;
      }
    }
  };

  async load(model: SttModelOption, onProgress?: (progress: LLMLoadProgress) => void): Promise<void> {
    if (!model.webModelId) throw new Error("This voice model is not available in the browser. Choose Whisper tiny.");
    if (this.worker && this.loadedId === model.id) return;
    await this.unload();

    const worker = new Worker(new URL("../workers/stt.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = this.onReply;
    worker.onerror = (e) => {
      const error = new Error(e.message || "The voice model could not be started.");
      this.loading?.reject(error);
      this.loading = null;
      for (const p of this.pending.values()) p.reject(error);
      this.pending.clear();
    };
    this.worker = worker;
    try {
      await new Promise<void>((resolve, reject) => {
        this.loading = { resolve, reject, onProgress };
        this.send({ type: "load", model: model.webModelId as string });
      });
      this.loadedId = model.id;
    } catch (e) {
      await this.unload();
      throw e;
    }
  }

  transcribe(pcm: Int16Array): Promise<string> {
    if (!this.worker) return Promise.reject(new Error("The voice model isn't loaded."));
    const audio = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) audio[i] = pcm[i] / 32768;
    const id = this.nextId++;
    return new Promise<string>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.send({ type: "transcribe", id, audio }, [audio.buffer]);
    });
  }

  async unload(): Promise<void> {
    this.worker?.terminate();
    this.worker = null;
    this.loadedId = null;
    this.loading = null;
    for (const p of this.pending.values()) p.reject(new Error("The voice model was closed."));
    this.pending.clear();
  }
}

/** Frees the browser's stored copy of the voice model files. */
export async function deleteWebSttModels(): Promise<number> {
  if (typeof caches === "undefined") return 0;
  let freed = 0;
  for (const name of await caches.keys()) {
    if (!/transformers/i.test(name)) continue;
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      if (/kokoro/i.test(request.url)) continue; // the spoken-reply voice has its own delete
      const response = await cache.match(request);
      freed += Number(response?.headers.get("content-length") ?? 0);
      await cache.delete(request);
    }
  }
  return freed;
}
