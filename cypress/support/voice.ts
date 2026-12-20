/** Fakes for the voice specs: a speech engine, a microphone and a speech synthesiser. */
import { STT_TEST_ENGINE_KEY } from "../../src/features/ai/constants";

export interface FakeVoiceOptions {
  /** What the speech engine "hears", one entry per recording; the last repeats. Default: nothing. */
  transcripts?: string[];
  /** Makes load() throw this message. */
  loadError?: string;
  /** Makes the microphone refuse. */
  micDenied?: boolean;
  /** The synthesiser's voices: local ones are used, remote ones must not be. Default: one local English voice. */
  voices?: { name: string; lang: string; localService: boolean; default?: boolean }[];
  /** Keeps the real speech engine (the browser's Whisper) instead of the fake one. */
  realEngine?: boolean;
  /** A WAV clip (base64) the microphone plays instead of a tone, for tests that use the real engine. */
  micClipBase64?: string;
  /** Says there is no speech engine at all (neither the app's nor the browser's). */
  noEngine?: boolean;
}

/** Installs the fakes before the app loads. Records what happened on `window.__voice`. */
export function installFakeVoice(win: Window, options: FakeVoiceOptions = {}) {
  const w = win as unknown as Record<string, unknown>;
  const log = { loaded: [] as string[], unloads: 0, samples: [] as number[], spoken: [] as string[], micRequests: 0 };
  w.__voice = log;

  if (options.noEngine) {
    w[STT_TEST_ENGINE_KEY] = null;
  } else if (!options.realEngine) {
    let calls = 0;
    w[STT_TEST_ENGINE_KEY] = () => ({
      kind: "native" as const,
      async load(model: { id: string }, onProgress?: (p: { progress: number; text: string }) => void) {
        onProgress?.({ progress: 0.4, text: "Downloading" });
        await new Promise((r) => setTimeout(r, 150));
        if (options.loadError) throw new Error(options.loadError);
        log.loaded.push(model.id);
      },
      async transcribe(pcm: Int16Array) {
        log.samples.push(pcm.length);
        const list = options.transcripts ?? [""];
        return list[Math.min(calls++, list.length - 1)];
      },
      async unload() {
        log.unloads += 1;
      },
    });
  }

  // A microphone that produces a steady tone, so the recorder has something to read.
  const media = win.navigator.mediaDevices ?? ({} as MediaDevices);
  Object.defineProperty(win.navigator, "mediaDevices", { value: media, configurable: true });
  media.getUserMedia = async () => {
    log.micRequests += 1;
    if (options.micDenied) throw new DOMException("denied", "NotAllowedError");
    const context = new (win as unknown as { AudioContext: typeof AudioContext }).AudioContext();
    const destination = context.createMediaStreamDestination();
    if (options.micClipBase64) {
      // Plays a recorded phrase, then silence, so the recorder hears someone speak and then pause.
      const bytes = Uint8Array.from(win.atob(options.micClipBase64), (c) => c.charCodeAt(0));
      const buffer = await context.decodeAudioData(bytes.buffer);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(destination);
      source.start();
      return destination.stream;
    }
    const oscillator = context.createOscillator();
    oscillator.frequency.value = 220;
    oscillator.connect(destination);
    oscillator.start();
    return destination.stream;
  };

  const voices = (options.voices ?? [{ name: "Fake", lang: "en-US", localService: true, default: true }]).map((v) => ({ voiceURI: v.name, default: false, ...v }));
  const synth = win.speechSynthesis;
  synth.getVoices = () => voices as unknown as SpeechSynthesisVoice[];
  synth.speak = (utterance: SpeechSynthesisUtterance) => {
    log.spoken.push((utterance as unknown as { text: string }).text);
    utterance.onstart?.(new Event("start") as SpeechSynthesisEvent);
    setTimeout(() => utterance.onend?.(new Event("end") as SpeechSynthesisEvent), 10);
  };
  synth.cancel = () => {};
  (win as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
    text: string;
    voice: unknown = null;
    lang = "";
    onstart: ((e: Event) => void) | null = null;
    onend: ((e: Event) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  };
}

export const voiceLog = (win: Window) => (win as unknown as { __voice: { loaded: string[]; unloads: number; samples: number[]; spoken: string[]; micRequests: number } }).__voice;
