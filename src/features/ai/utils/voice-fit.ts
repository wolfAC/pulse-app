/** How well a voice model suits this device, from how long it took to read a 3 second test clip (a worst case). */
export type VoiceFit = "recommended" | "works_slow" | "not_recommended" | "untested";

export const VOICE_FIT_TEXT: Record<VoiceFit, string> = {
  recommended: "Quick on your device",
  works_slow: "Works, but slow",
  not_recommended: "Too slow here",
  untested: "Not tested yet",
};

/**
 * The test clip is a tone, so the model keeps writing until its limit: a worst case, roughly three times
 * what a spoken phrase takes. These limits are set for that (measured in a browser: tiny 3.8 s, base 4.0 s).
 */
export function voiceFit(ms: number | undefined): VoiceFit {
  if (ms === undefined || !Number.isFinite(ms)) return "untested";
  if (ms <= 8000) return "recommended";
  if (ms <= 20000) return "works_slow";
  return "not_recommended";
}

/** A 3 second tone at a speaking level: enough sound to make the model do real work, with no words in it. */
export function testClip(seconds = 3, rate = 16_000): Int16Array {
  const clip = new Int16Array(seconds * rate);
  for (let i = 0; i < clip.length; i++) clip[i] = Math.round(Math.sin((2 * Math.PI * 220 * i) / rate) * 0.25 * 32767);
  return clip;
}
