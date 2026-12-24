"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { usePrefs } from "@/lib/prefs/usePrefs";

import { speakable } from "../voice/audio";
import { pickLocalVoice } from "../voice/pick-voice";
import { splitSentences } from "../voice/speech-text";
import { DEFAULT_TTS_VOICE, getTtsEngine, type TtsEngine } from "../voice/tts-engine";

const supported = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

/**
 * Reads text aloud on this device. With the natural voice downloaded (Settings) it plays Kokoro, sentence by
 * sentence so the first one starts while the rest are still being made; otherwise, or if that fails, the
 * built-in voice. Silent when there is neither.
 */
export function useVoiceOutput() {
  const [speaking, setSpeaking] = useState(false);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const neural = usePrefs((p) => p.ttsDownloaded).data ?? false;
  const neuralVoice = usePrefs((p) => p.ttsVoiceId).data ?? DEFAULT_TTS_VOICE;
  const neuralRef = useRef({ neural, neuralVoice });
  neuralRef.current = { neural, neuralVoice };

  const run = useRef(0); // bumps on every speak/stop so stale work quits
  const ctxRef = useRef<AudioContext | null>(null);
  const sources = useRef<Set<AudioBufferSourceNode>>(new Set());
  const engineRef = useRef<TtsEngine | null>(null);

  useEffect(() => {
    if (!supported()) return;
    const load = () => {
      voiceRef.current = pickLocalVoice(window.speechSynthesis.getVoices());
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel();
    };
  }, []);

  const halt = useCallback(() => {
    run.current++;
    for (const s of sources.current) {
      s.onended = null;
      try {
        s.stop();
      } catch {
        // already stopped
      }
    }
    sources.current.clear();
    if (supported()) window.speechSynthesis.cancel();
  }, []);

  useEffect(
    () => () => {
      halt();
      void ctxRef.current?.close();
      ctxRef.current = null;
      void engineRef.current?.unload();
      engineRef.current = null;
    },
    [halt],
  );

  const stop = useCallback(() => {
    halt();
    setSpeaking(false);
  }, [halt]);

  /** The built-in voice, one sentence at a time with default rate and pitch. */
  const speakBuiltIn = useCallback((sentences: string[], token: number) => {
    const voice = voiceRef.current ?? (supported() ? pickLocalVoice(window.speechSynthesis.getVoices()) : null);
    voiceRef.current = voice;
    if (!supported() || !voice || sentences.length === 0) {
      setSpeaking(false);
      return;
    }
    sentences.forEach((sentence, i) => {
      const utterance = new SpeechSynthesisUtterance(sentence);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 1;
      utterance.pitch = 1;
      if (i === 0) utterance.onstart = () => run.current === token && setSpeaking(true);
      if (i === sentences.length - 1) {
        utterance.onend = () => run.current === token && setSpeaking(false);
        utterance.onerror = () => run.current === token && setSpeaking(false);
      }
      window.speechSynthesis.speak(utterance);
    });
  }, []);

  const speakNeural = useCallback(
    async (sentences: string[], token: number, voiceId: string, ctx: AudioContext): Promise<boolean> => {
      let started = false;
      try {
        const engine = engineRef.current ?? (await getTtsEngine());
        if (!engine || run.current !== token) return !!engine;
        engineRef.current = engine;
        await engine.load();
        if (ctx.state === "suspended") await ctx.resume();

        let startAt = ctx.currentTime + 0.05;
        let lastSource: AudioBufferSourceNode | null = null;
        for (const sentence of sentences) {
          const audio = await engine.synth(sentence, voiceId);
          if (run.current !== token) return true;
          const buffer = ctx.createBuffer(1, audio.samples.length, audio.rate);
          buffer.copyToChannel(audio.samples as Float32Array<ArrayBuffer>, 0);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          startAt = Math.max(startAt, ctx.currentTime + 0.02);
          source.start(startAt);
          startAt += buffer.duration + 0.12; // a short breath between sentences
          sources.current.add(source);
          started = true;
          source.onended = () => {
            sources.current.delete(source);
            if (source === lastSource && run.current === token) setSpeaking(false);
          };
          if (sources.current.size === 1) setSpeaking(true);
          lastSource = source;
        }
        // The last source may already have ended while a later one was being made.
        if (lastSource && sources.current.size === 0 && run.current === token) setSpeaking(false);
        return true;
      } catch (e) {
        console.warn("Natural voice failed", e);
        // Fall back to the built-in voice only if nothing was said yet, so a reply is never read twice.
        if (started && run.current === token) setSpeaking(false);
        return started;
      }
    },
    [],
  );

  const speak = useCallback(
    (text: string, voiceOverride?: string) => {
      const words = speakable(text);
      if (!words) return;
      halt();
      const token = run.current;
      const sentences = splitSentences(words);
      const { neural: useNeural, neuralVoice } = neuralRef.current;
      if (!useNeural) {
        speakBuiltIn(sentences, token);
        return;
      }
      // The audio context is made here, inside the tap or click, so the browser lets it play.
      const ctx = ctxRef.current ?? new AudioContext();
      ctxRef.current = ctx;
      void ctx.resume().catch(() => {});
      void speakNeural(sentences, token, voiceOverride ?? neuralVoice, ctx).then((ok) => {
        if (!ok && run.current === token) speakBuiltIn(sentences, token);
      });
    },
    [halt, speakBuiltIn, speakNeural],
  );

  return { speak, stop, speaking, canSpeak: supported() || neural };
}
