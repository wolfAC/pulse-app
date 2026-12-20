"use client";

import { useCallback, useEffect, useState } from "react";

import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import { sttModelsFor, type SttModelOption } from "../constants";
import type { LLMLoadProgress } from "../types";
import { testClip } from "../utils/voice-fit";
import { deleteSttModels, getSttEngine, type SttEngine } from "../voice/stt-engine";

const NONE: string[] = [];
const NO_BENCHMARKS: Record<string, number> = {};

const reason = (e: unknown, fallback: string) => {
  if (typeof e === "string" && e) return e;
  const message = (e as { message?: unknown } | null)?.message;
  return typeof message === "string" && message ? message : fallback;
};

export type VoiceBusy = { kind: "download" | "check"; modelId: string } | null;

/**
 * Settings side of voice input, in the same steps as the assistant model: choose a model, download it
 * (a load that is then released, so Settings holds no memory), check how fast this device reads speech,
 * delete. The mic loads the chosen model when it is used.
 */
export function useVoiceModels() {
  const [available, setAvailable] = useState(false);
  const [kind, setKind] = useState<SttEngine["kind"]>(undefined);
  const chosenId = usePrefs((p) => p.sttModelId).data ?? null;
  const downloadedIds = usePrefs((p) => p.sttDownloadedIds).data ?? NONE;
  const benchmarks = usePrefs((p) => p.sttBenchmarks).data ?? NO_BENCHMARKS;
  const updatePrefs = useUpdatePrefs();
  const [busy, setBusy] = useState<VoiceBusy>(null);
  const [progress, setProgress] = useState<LLMLoadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void getSttEngine().then((engine) => {
      if (!alive) return;
      setAvailable(!!engine);
      setKind(engine?.kind);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Each runtime can only run its own models.
  const models = sttModelsFor(kind);
  // With nothing chosen, the first model is the one the mic will offer.
  const activeId = models.find((m) => m.id === chosenId)?.id ?? models[0].id;

  /** Saves the choice. Returns true when the model is already on the device and can be used at once. */
  const select = useCallback(
    async (model: SttModelOption): Promise<boolean> => {
      try {
        await updatePrefs.mutateAsync({ sttModelId: model.id });
      } catch (e) {
        toast({ variant: "destructive", title: "Couldn't save the voice model choice", description: reason(e, "Something went wrong.") });
        return false;
      }
      if (!downloadedIds.includes(model.id)) return false;
      toast({ title: "Voice model changed", description: `The mic will use ${model.label}.` });
      return true;
    },
    [downloadedIds, updatePrefs],
  );

  const download = useCallback(
    async (model: SttModelOption) => {
      const engine = await getSttEngine();
      if (!engine || busy) return;
      setError(null);
      setProgress({ progress: 0, text: "" });
      setBusy({ kind: "download", modelId: model.id });
      try {
        await engine.load(model, setProgress);
        await engine.unload();
        updatePrefs.mutate({ sttModelId: model.id, sttDownloadedIds: [...new Set([...downloadedIds, model.id])] });
        toast({ title: "Voice model ready", description: `${model.label} is on this device and will be used by the mic.` });
      } catch (e) {
        const message = reason(e, "The voice model could not be downloaded.");
        setError(message);
        toast({ variant: "destructive", title: "Couldn't get the voice model", description: message });
      } finally {
        setBusy(null);
        setProgress(null);
      }
    },
    [busy, downloadedIds, updatePrefs],
  );

  /**
   * Times each downloaded model on a short test clip. With none downloaded yet, the smallest is
   * downloaded first, as the assistant model check does.
   */
  const check = useCallback(async () => {
    const engine = await getSttEngine();
    if (!engine || busy) return;
    setError(null);
    const onDevice = models.filter((m) => downloadedIds.includes(m.id));
    const targets = onDevice.length > 0 ? onDevice : [[...models].sort((a, b) => a.downloadMB - b.downloadMB)[0]];
    const results: Record<string, number> = { ...benchmarks };
    try {
      for (const model of targets) {
        setProgress({ progress: 0, text: "" });
        setBusy({ kind: "check", modelId: model.id });
        await engine.load(model, setProgress);
        const started = performance.now();
        await engine.transcribe(testClip());
        results[model.id] = Math.round(performance.now() - started);
        await engine.unload();
      }
      updatePrefs.mutate({
        sttBenchmarks: results,
        sttDownloadedIds: [...new Set([...downloadedIds, ...targets.map((m) => m.id)])],
      });
      toast({ title: "Device checked", description: "Each voice model on this device now shows how quick it is here." });
    } catch (e) {
      const message = reason(e, "The device check could not finish.");
      setError(message);
      toast({ variant: "destructive", title: "Couldn't check the device", description: message });
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [benchmarks, busy, downloadedIds, models, updatePrefs]);

  const removeAll = useCallback(async () => {
    try {
      const freed = await deleteSttModels();
      updatePrefs.mutate({ sttModelId: null, sttDownloadedIds: [], sttBenchmarks: {} });
      toast({ title: "Voice models deleted", description: freed > 0 ? `${Math.round(freed / 1e6)} MB freed.` : "Nothing was stored." });
    } catch (e) {
      toast({ variant: "destructive", title: "Couldn't delete the voice models", description: reason(e, "Something went wrong.") });
    }
  }, [updatePrefs]);

  return { available, models, activeId, downloadedIds, benchmarks, busy, progress, error, select, download, check, removeAll };
}
