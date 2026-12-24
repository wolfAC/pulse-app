/// <reference lib="webworker" />
// Text to speech in the browser: Kokoro (ONNX, 8-bit) through kokoro-js, off the main thread. Text goes in,
// audio samples come out; nothing is uploaded. The model files come from Hugging Face once and stay in the
// browser's cache.
import { env } from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";

env.allowLocalModels = false;

export const TTS_MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

export type TtsRequest =
  | { type: "load" }
  | { type: "speak"; id: number; text: string; voice: string; speed: number }
  | { type: "unload" };

export type TtsReply =
  | { type: "progress"; progress: number; text: string }
  | { type: "loaded" }
  | { type: "audio"; id: number; samples: Float32Array; rate: number }
  | { type: "error"; id?: number; message: string };

type Voice = Parameters<KokoroTTS["generate"]>[1] extends infer O ? (O extends { voice?: infer V } ? V : never) : never;

let tts: KokoroTTS | null = null;
const post = (reply: TtsReply, transfer: Transferable[] = []) => self.postMessage(reply, transfer);
const messageOf = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

self.onmessage = async (event: MessageEvent<TtsRequest>) => {
  const request = event.data;
  if (request.type === "unload") {
    tts = null;
    return;
  }

  if (request.type === "load") {
    const files = new Map<string, { loaded: number; total: number }>();
    try {
      tts = await KokoroTTS.from_pretrained(TTS_MODEL_ID, {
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
          post({ type: "progress", progress: total ? Math.min(1, loaded / total) : 0, text: "Downloading the voice" });
        },
      });
      post({ type: "loaded" });
    } catch (e) {
      tts = null;
      post({ type: "error", message: messageOf(e, "The voice could not be loaded.") });
    }
    return;
  }

  if (!tts) {
    post({ type: "error", id: request.id, message: "The voice isn't loaded." });
    return;
  }
  try {
    const out = await tts.generate(request.text, { voice: request.voice as Voice, speed: request.speed });
    const samples = out.audio;
    post({ type: "audio", id: request.id, samples, rate: out.sampling_rate }, [samples.buffer]);
  } catch (e) {
    post({ type: "error", id: request.id, message: messageOf(e, "The speech could not be made.") });
  }
};
