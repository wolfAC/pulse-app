import type { LLMLoadProgress } from "../types";
import type { TtsReply, TtsRequest } from "../workers/tts.worker";
import type { SpokenAudio, TtsEngine } from "./tts-engine";

type Pending = { resolve: (audio: SpokenAudio) => void; reject: (error: Error) => void };

/** Kokoro (ONNX, 8-bit) in a web worker through kokoro-js. The first load downloads the files and the browser keeps them. */
export class NeuralTtsEngine implements TtsEngine {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private loading: { resolve: () => void; reject: (error: Error) => void; onProgress?: (p: LLMLoadProgress) => void } | null = null;
  private ready = false;

  private onReply = (event: MessageEvent<TtsReply>) => {
    const reply = event.data;
    if (reply.type === "progress") {
      this.loading?.onProgress?.({ progress: reply.progress, text: reply.text });
    } else if (reply.type === "loaded") {
      this.ready = true;
      this.loading?.resolve();
      this.loading = null;
    } else if (reply.type === "audio") {
      this.pending.get(reply.id)?.resolve({ samples: reply.samples, rate: reply.rate });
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

  async load(onProgress?: (progress: LLMLoadProgress) => void): Promise<void> {
    if (this.worker && this.ready) return;
    await this.unload();
    const worker = new Worker(new URL("../workers/tts.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = this.onReply;
    worker.onerror = (e) => {
      const error = new Error(e.message || "The voice could not be started.");
      this.loading?.reject(error);
      this.loading = null;
      for (const p of this.pending.values()) p.reject(error);
      this.pending.clear();
    };
    this.worker = worker;
    try {
      await new Promise<void>((resolve, reject) => {
        this.loading = { resolve, reject, onProgress };
        worker.postMessage({ type: "load" } satisfies TtsRequest);
      });
    } catch (e) {
      await this.unload();
      throw e;
    }
  }

  synth(text: string, voice: string): Promise<SpokenAudio> {
    if (!this.worker || !this.ready) return Promise.reject(new Error("The voice isn't loaded."));
    const id = this.nextId++;
    return new Promise<SpokenAudio>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker?.postMessage({ type: "speak", id, text, voice, speed: 1 } satisfies TtsRequest);
    });
  }

  async unload(): Promise<void> {
    this.worker?.terminate();
    this.worker = null;
    this.ready = false;
    this.loading = null;
    for (const p of this.pending.values()) p.reject(new Error("The voice was closed."));
    this.pending.clear();
  }
}

/** Frees the browser's stored copy of the Kokoro files only (Whisper files stay). */
export async function deleteNeuralTtsFiles(): Promise<number> {
  if (typeof caches === "undefined") return 0;
  let freed = 0;
  for (const name of await caches.keys()) {
    if (!/transformers/i.test(name)) continue;
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      if (!/kokoro/i.test(request.url)) continue;
      const response = await cache.match(request);
      freed += Number(response?.headers.get("content-length") ?? 0);
      await cache.delete(request);
    }
  }
  return freed;
}
