import type { LLMLoadProgress } from "../types";

export const TTS_TEST_ENGINE_KEY = "__PULSE_TTS_TEST_ENGINE__";

/** Kokoro voices offered in Settings (all American or British English). */
export const TTS_VOICES = [
  { id: "af_heart", label: "Heart", note: "Warm, female (US)" },
  { id: "af_bella", label: "Bella", note: "Bright, female (US)" },
  { id: "am_michael", label: "Michael", note: "Calm, male (US)" },
  { id: "bf_emma", label: "Emma", note: "Clear, female (UK)" },
  { id: "bm_george", label: "George", note: "Steady, male (UK)" },
] as const;
export const DEFAULT_TTS_VOICE = "af_heart";
export const TTS_DOWNLOAD_MB = 92;

export type SpokenAudio = { samples: Float32Array; rate: number };

/** Natural speech on this device. Text goes in, audio samples come back. */
export interface TtsEngine {
  load(onProgress?: (progress: LLMLoadProgress) => void): Promise<void>;
  synth(text: string, voice: string): Promise<SpokenAudio>;
  unload(): Promise<void>;
}

/** A test can inject an engine, or set the key to null for "none". Absent means use the real one. */
function testEngine(): { engine: TtsEngine | null } | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  if (!(TTS_TEST_ENGINE_KEY in w)) return null;
  const factory = w[TTS_TEST_ENGINE_KEY];
  return { engine: typeof factory === "function" ? (factory as () => TtsEngine)() : null };
}

const canRun = () => typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" && typeof AudioContext !== "undefined";

let shared: TtsEngine | null = null;

/** The neural voice for this runtime (browsers and the apps' webviews alike), or null when it cannot run. */
export async function getTtsEngine(): Promise<TtsEngine | null> {
  if (shared) return shared;
  const fake = testEngine();
  if (fake) return (shared = fake.engine);
  if (!canRun()) return null;
  const { NeuralTtsEngine } = await import("./neural-tts-engine");
  return (shared = new NeuralTtsEngine());
}

/** Frees the stored voice files. Returns the bytes freed. */
export async function deleteTtsModel(): Promise<number> {
  const engine = shared;
  shared = null;
  await engine?.unload();
  const { deleteNeuralTtsFiles } = await import("./neural-tts-engine");
  return deleteNeuralTtsFiles();
}
