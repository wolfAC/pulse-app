/// <reference lib="webworker" />
// Speech to text in the browser: Whisper (ONNX) through transformers.js, off the main thread. The audio
// goes in as 16 kHz samples and only text comes out; nothing is uploaded. The model files come from
// Hugging Face once and are kept in the browser's cache.
import { env, pipeline } from "@huggingface/transformers";

env.allowLocalModels = false;

export type SttRequest =
  | { type: "load"; model: string }
  | { type: "transcribe"; id: number; audio: Float32Array }
  | { type: "unload" };

export type SttReply =
  | { type: "progress"; progress: number; text: string }
  | { type: "loaded" }
  | { type: "text"; id: number; text: string }
  | { type: "error"; id?: number; message: string };

type Transcriber = (audio: Float32Array) => Promise<{ text: string } | { text: string }[]>;

let transcriber: Transcriber | null = null;
const post = (reply: SttReply) => self.postMessage(reply);
const messageOf = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

self.onmessage = async (event: MessageEvent<SttRequest>) => {
  const request = event.data;
  if (request.type === "unload") {
    transcriber = null;
    return;
  }

  if (request.type === "load") {
    // One download bar across the model's files: bytes so far over bytes expected.
    const files = new Map<string, { loaded: number; total: number }>();
    try {
      transcriber = (await pipeline("automatic-speech-recognition", request.model, {
        dtype: "q8",
        device: "wasm",
        progress_callback: (info: { status?: string; file?: string; loaded?: number; total?: number }) => {
          if (info.status !== "progress" || !info.file || !info.total) return;
          files.set(info.file, { loaded: info.loaded ?? 0, total: info.total });
          let loaded = 0;
          let total = 0;
          for (const f of files.values()) {
            loaded += f.loaded;
            total += f.total;
          }
          post({ type: "progress", progress: total ? Math.min(1, loaded / total) : 0, text: "Downloading the voice model" });
        },
      })) as unknown as Transcriber;
      post({ type: "loaded" });
    } catch (e) {
      transcriber = null;
      post({ type: "error", message: messageOf(e, "The voice model could not be loaded.") });
    }
    return;
  }

  if (!transcriber) {
    post({ type: "error", id: request.id, message: "The voice model isn't loaded." });
    return;
  }
  try {
    const out = await transcriber(request.audio);
    const text = Array.isArray(out) ? out.map((o) => o.text).join(" ") : out.text;
    post({ type: "text", id: request.id, text });
  } catch (e) {
    post({ type: "error", id: request.id, message: messageOf(e, "The speech could not be read.") });
  }
};
