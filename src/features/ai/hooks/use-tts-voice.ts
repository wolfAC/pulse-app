"use client";

import { useCallback, useEffect, useState } from "react";

import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import type { LLMLoadProgress } from "../types";
import { DEFAULT_TTS_VOICE, deleteTtsModel, getTtsEngine } from "../voice/tts-engine";

const reason = (e: unknown, fallback: string) => {
  const message = (e as { message?: unknown } | null)?.message;
  return typeof message === "string" && message ? message : fallback;
};

/** Settings side of the natural reply voice: download it once, choose a voice, delete it. */
export function useTtsVoice() {
  const [available, setAvailable] = useState(false);
  const downloaded = usePrefs((p) => p.ttsDownloaded).data ?? false;
  const voiceId = usePrefs((p) => p.ttsVoiceId).data ?? DEFAULT_TTS_VOICE;
  const updatePrefs = useUpdatePrefs();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<LLMLoadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void getTtsEngine().then((engine) => alive && setAvailable(!!engine));
    return () => {
      alive = false;
    };
  }, []);

  const download = useCallback(async () => {
    const engine = await getTtsEngine();
    if (!engine || busy) return;
    setError(null);
    setProgress({ progress: 0, text: "" });
    setBusy(true);
    try {
      await engine.load(setProgress);
      await engine.unload();
      updatePrefs.mutate({ ttsDownloaded: true });
      toast({ title: "Natural voice ready", description: "Spoken replies will use it, on this device." });
    } catch (e) {
      const message = reason(e, "The voice could not be downloaded.");
      setError(message);
      toast({ variant: "destructive", title: "Couldn't get the natural voice", description: message });
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }, [busy, updatePrefs]);

  const choose = useCallback(
    async (id: string) => {
      try {
        await updatePrefs.mutateAsync({ ttsVoiceId: id });
        toast({ title: "Voice changed", description: "Spoken replies will use it." });
      } catch (e) {
        toast({ variant: "destructive", title: "Couldn't save the voice", description: reason(e, "Something went wrong.") });
      }
    },
    [updatePrefs],
  );

  const remove = useCallback(async () => {
    try {
      const freed = await deleteTtsModel();
      updatePrefs.mutate({ ttsDownloaded: false });
      toast({ title: "Natural voice deleted", description: freed > 0 ? `${Math.round(freed / 1e6)} MB freed.` : "Nothing was stored." });
    } catch (e) {
      toast({ variant: "destructive", title: "Couldn't delete the voice", description: reason(e, "Something went wrong.") });
    }
  }, [updatePrefs]);

  return { available, downloaded, voiceId, busy, progress, error, download, choose, remove };
}
