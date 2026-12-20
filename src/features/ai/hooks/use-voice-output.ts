"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { speakable } from "../voice/audio";

const supported = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

/** Voices that run on this device. A cloud voice would send the words away, so it is never used. */
export function pickLocalVoice(voices: readonly SpeechSynthesisVoice[], lang = "en"): SpeechSynthesisVoice | null {
  const local = voices.filter((v) => v.localService);
  return local.find((v) => v.lang.toLowerCase().startsWith(lang) && v.default) ?? local.find((v) => v.lang.toLowerCase().startsWith(lang)) ?? null;
}

/** Reads text aloud with an on-device voice. Silent when there is none. */
export function useVoiceOutput() {
  const [speaking, setSpeaking] = useState(false);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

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

  const stop = useCallback(() => {
    if (!supported()) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string) => {
      // Some browsers list their voices late, so look again if none was found yet.
      const voice = voiceRef.current ?? (supported() ? pickLocalVoice(window.speechSynthesis.getVoices()) : null);
      voiceRef.current = voice;
      const words = speakable(text);
      if (!supported() || !voice || !words) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(words);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [],
  );

  return { speak, stop, speaking, canSpeak: supported() };
}
