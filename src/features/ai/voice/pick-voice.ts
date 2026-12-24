// Choosing the built-in voice. Kept apart from the hook so tests can import it without the app's path aliases.

/** Names the OS gives its better voices; these sound far less robotic than the plain default. */
const BETTER_VOICE = /enhanced|premium|neural|natural|siri|samantha|ava|allison|serena|daniel|google (us|uk)/i;

/** Voices that run on this device. A cloud voice would send the words away, so it is never used. Better-sounding ones come first. */
export function pickLocalVoice(voices: readonly SpeechSynthesisVoice[], lang = "en"): SpeechSynthesisVoice | null {
  const local = voices.filter((v) => v.localService && v.lang.toLowerCase().startsWith(lang));
  return local.find((v) => BETTER_VOICE.test(v.name)) ?? local.find((v) => v.default) ?? local[0] ?? null;
}
