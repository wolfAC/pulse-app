"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import { sttModelsFor } from "../constants";
import { concatChunks, floatToPcm16, resampleTo16k, rms, SilenceGate } from "../voice/audio";
import { getSttEngine, type SttEngine } from "../voice/stt-engine";

export type VoiceStatus = "unavailable" | "idle" | "needs_model" | "downloading" | "listening" | "transcribing" | "error";

interface Options {
  /** Called with the words that were heard. The screen decides what to do with them. */
  onText: (text: string) => void;
}

const NONE: string[] = [];

/** The text of a failure: Tauri rejects with a string; other code throws errors (possibly from another frame). */
function errorText(e: unknown, fallback: string): string {
  if (typeof e === "string" && e) return e;
  const message = (e as { message?: unknown } | null)?.message;
  return typeof message === "string" && message ? message : fallback;
}

/**
 * Microphone to text, all on this device: records, stops by itself when the speaker pauses, sends the
 * samples to the speech engine and hands back text. The audio lives in memory only until it is read.
 */
export function useVoiceInput({ onText }: Options) {
  const [status, setStatus] = useState<VoiceStatus>("unavailable");
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const sttModelId = usePrefs((p) => p.sttModelId).data ?? null;
  const downloadedIds = usePrefs((p) => p.sttDownloadedIds).data ?? NONE;
  const [kind, setKind] = useState<SttEngine["kind"]>(undefined);
  // Each runtime can only run its own models.
  const choices = sttModelsFor(kind);
  const model = choices.find((m) => m.id === sttModelId) ?? choices[0];
  const downloaded = downloadedIds.includes(model.id);
  const updatePrefs = useUpdatePrefs();

  const engineRef = useRef<SttEngine | null>(null);
  /** The model currently in the engine's memory. */
  const loadedIdRef = useRef<string | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;
  const sessionRef = useRef<{ stop: (keep: boolean) => void } | null>(null);

  useEffect(() => {
    let alive = true;
    void getSttEngine().then((engine) => {
      if (!alive) return;
      engineRef.current = engine;
      if (!engine) return;
      setKind(engine.kind);
      const hasMic = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
      setStatus(hasMic ? "idle" : "unavailable");
    });
    return () => {
      alive = false;
      sessionRef.current?.stop(false);
    };
  }, []);

  /** Loads the model (downloading it the first time). Resolves true when it is ready. */
  const ensureModel = useCallback(async (): Promise<boolean> => {
    const engine = engineRef.current;
    if (!engine) return false;
    if (loadedIdRef.current === model.id) return true;
    try {
      await engine.load(model, (p) => setProgress(p.progress));
      loadedIdRef.current = model.id;
      const patch: { sttModelId?: string; sttDownloadedIds?: string[] } = {};
      if (sttModelId !== model.id) patch.sttModelId = model.id;
      if (!downloadedIds.includes(model.id)) patch.sttDownloadedIds = [...downloadedIds, model.id];
      if (Object.keys(patch).length > 0) updatePrefs.mutate(patch);
      return true;
    } catch (e) {
      setError(errorText(e, "The voice model could not be loaded."));
      return false;
    }
  }, [downloadedIds, model, sttModelId, updatePrefs]);

  /** Downloads the voice model the person agreed to, then is ready to listen. */
  const downloadModel = useCallback(async () => {
    setError(null);
    setProgress(0);
    setStatus("downloading");
    const ok = await ensureModel();
    setStatus(ok ? "idle" : "error");
  }, [ensureModel]);

  const start = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || status === "listening" || status === "transcribing" || status === "downloading") return;
    setError(null);
    if (!downloaded && loadedIdRef.current !== model.id) {
      setStatus("needs_model");
      return;
    }
    if (loadedIdRef.current !== model.id) {
      setStatus("downloading");
      const ok = await ensureModel();
      if (!ok) {
        setStatus("error");
        return;
      }
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch {
      setError("Microphone access was blocked. Allow it in your system settings, or type instead.");
      setStatus("error");
      return;
    }

    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const processor = context.createScriptProcessor(4096, 1, 1);
    const chunks: Float32Array[] = [];
    const gate = new SilenceGate();
    let finished = false;

    const finish = async (keep: boolean, reason?: string) => {
      if (finished) return;
      finished = true;
      processor.onaudioprocess = null;
      source.disconnect();
      processor.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      const rate = context.sampleRate;
      void context.close();
      sessionRef.current = null;
      setLevel(0);
      if (!keep) {
        setStatus("idle");
        return;
      }
      if (reason === "nothing_heard") {
        setError("I didn't hear anything. Tap the mic and try again.");
        setStatus("idle");
        return;
      }
      setStatus("transcribing");
      try {
        const samples = floatToPcm16(resampleTo16k(concatChunks(chunks), rate));
        const text = (await engine.transcribe(samples)).trim();
        setStatus("idle");
        if (text) onTextRef.current(text);
        else setError("I couldn't make out any words. Try again a little closer to the mic.");
      } catch (e) {
        setError(errorText(e, "Could not read the speech."));
        setStatus("error");
      }
    };

    processor.onaudioprocess = (event) => {
      const block = new Float32Array(event.inputBuffer.getChannelData(0));
      chunks.push(block);
      const loudness = rms(block);
      setLevel(Math.min(1, loudness * 8));
      const verdict = gate.push(loudness, block.length / context.sampleRate);
      if (verdict === "stop") void finish(true);
      else if (verdict === "nothing_heard") void finish(true, "nothing_heard");
    };
    source.connect(processor);
    processor.connect(context.destination);
    sessionRef.current = { stop: (keep) => void finish(keep) };
    setStatus("listening");
  }, [downloaded, ensureModel, model.id, status]);

  /** Stops listening and reads what was said. */
  const stop = useCallback(() => sessionRef.current?.stop(true), []);
  /** Stops listening and throws the audio away. */
  const cancel = useCallback(() => {
    sessionRef.current?.stop(false);
    if (status === "needs_model") setStatus("idle");
  }, [status]);

  return { status, level, error, progress, model, start, stop, cancel, downloadModel, dismissError: () => setError(null) };
}
