/** Pure audio helpers for voice input. No browser APIs here, so they can be tested directly. */

import { listLinesToSentences, toSpokenText } from "./speech-text";

export const STT_SAMPLE_RATE = 16000;
export const MAX_RECORD_SECONDS = 30;

/** Linear resampling of mono samples to 16 kHz, what the speech model expects. */
export function resampleTo16k(input: Float32Array, fromRate: number): Float32Array {
  if (fromRate === STT_SAMPLE_RATE || input.length === 0) return input;
  const ratio = fromRate / STT_SAMPLE_RATE;
  const length = Math.floor(input.length / ratio);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const pos = i * ratio;
    const index = Math.floor(pos);
    const frac = pos - index;
    const a = input[index];
    const b = input[Math.min(index + 1, input.length - 1)];
    out[i] = a + (b - a) * frac;
  }
  return out;
}

/** Floats in -1..1 to 16-bit samples (clipped). */
export function floatToPcm16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    out[i] = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767);
  }
  return out;
}

/** Joins recorded chunks into one array. */
export function concatChunks(chunks: readonly Float32Array[]): Float32Array {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Float32Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** Root-mean-square loudness of a block, 0 to 1. */
export function rms(block: Float32Array): number {
  if (block.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < block.length; i++) sum += block[i] * block[i];
  return Math.sqrt(sum / block.length);
}

export type GateEvent = "waiting" | "speaking" | "stop" | "nothing_heard";

/**
 * Decides when to stop listening: after speech has started and then gone quiet for `silenceSeconds`,
 * after `maxSeconds` in all, or when nothing at all was said for `patienceSeconds`.
 */
export class SilenceGate {
  private heard = false;
  private quiet = 0;
  private elapsed = 0;

  constructor(
    private readonly options: { threshold?: number; silenceSeconds?: number; patienceSeconds?: number; maxSeconds?: number } = {},
  ) {}

  push(level: number, seconds: number): GateEvent {
    const { threshold = 0.02, silenceSeconds = 1.4, patienceSeconds = 8, maxSeconds = MAX_RECORD_SECONDS } = this.options;
    this.elapsed += seconds;
    if (this.elapsed >= maxSeconds) return this.heard ? "stop" : "nothing_heard";
    if (level >= threshold) {
      this.heard = true;
      this.quiet = 0;
      return "speaking";
    }
    if (this.heard) {
      this.quiet += seconds;
      return this.quiet >= silenceSeconds ? "stop" : "speaking";
    }
    return this.elapsed >= patienceSeconds ? "nothing_heard" : "waiting";
  }
}

/** What to say aloud: markdown marks and links removed, written out as speech, trimmed to a few sentences. */
export function speakable(text: string, max = 480): string {
  const plain = toSpokenText(
    listLinesToSentences(
      text
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/https?:\/\/\S+/g, "")
        .replace(/[*_`#>|]/g, ""),
    ),
  );
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return stop > 60 ? cut.slice(0, stop + 1) : `${cut.trimEnd()}…`;
}
