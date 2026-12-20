"use client";

import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { toast } from "@/hooks/use-toast";
import { keys } from "@/lib/query/keys";
import type { Prefs } from "@/lib/prefs/types";
import { prefsRepo } from "@/repositories/prefsRepo";

import { deleteOtherModels, createEngine } from "../engines";
import type { LLMLoadProgress } from "../types";
import { isModelDownloadRunning, setModelDownloadRunning } from "../utils/download-guard";
import { errorMessage } from "../utils/error-message";
import { NOT_THE_DEVICES_FAULT } from "./use-model-recovery";

export interface ModelDownloadState {
  status: "idle" | "downloading";
  /** The model being downloaded (it can change when a smaller one is tried instead). */
  modelId: string | null;
  progress: LLMLoadProgress | null;
  /** The reason the last download failed; cleared when a new one starts. */
  error: string | null;
}

const IDLE: ModelDownloadState = { status: "idle", modelId: null, progress: null, error: null };

export interface StartModelDownload {
  /** The model asked for, then smaller models to try, in order, if it cannot be downloaded. */
  candidates: string[];
  labelOf: (modelId: string) => string;
}

/**
 * Downloads a model (loads it once, then frees it again) in a Web Worker. The work runs against the
 * query client, not the screen, so the person can leave Settings and use the rest of the app; the
 * progress is read back from the query cache when they return.
 */
async function runDownload(queryClient: QueryClient, { candidates, labelOf }: StartModelDownload) {
  const set = (patch: Partial<ModelDownloadState>) =>
    queryClient.setQueryData<ModelDownloadState>(keys.aiDownload, (s) => ({ ...(s ?? IDLE), ...patch }));
  const savePrefs = async (patch: Partial<Prefs>) => {
    const next = await prefsRepo.updatePrefs(patch);
    queryClient.setQueryData(keys.prefs, next);
    return next;
  };

  const target = candidates[0];
  let lastError = "The model could not be downloaded.";

  for (let i = 0; i < candidates.length; i++) {
    const id = candidates[i];
    set({ status: "downloading", modelId: id, progress: { progress: 0, text: "Starting" }, error: null });
    // Written before the (possibly fatal) load begins, so a crash can be told apart later.
    await savePrefs({ aiLoadingModelId: id });
    const engine = createEngine();
    try {
      await engine.load(id, (progress) => set({ progress }));
      await savePrefs({
        aiLoadingModelId: null,
        aiDownloadedModelId: id,
        ...(id !== target ? { aiModelId: id } : {}),
      });
      await deleteOtherModels(id).catch(() => undefined);
      await engine.unload().catch(() => undefined);
      set(IDLE);
      toast({
        title: id === target ? "Model downloaded" : `${labelOf(id)} downloaded`,
        description:
          id === target
            ? "The assistant can use it now, even offline. Other models were removed."
            : `${labelOf(target)} failed, so ${labelOf(id)} is now used. Other models were removed.`,
      });
      return;
    } catch (e) {
      await engine.unload().catch(() => undefined);
      lastError = errorMessage(e, "The model could not be downloaded.");
      const blame = !NOT_THE_DEVICES_FAULT.test(lastError);
      const current = (await prefsRepo.getPrefs()).aiFailedModels;
      await savePrefs({
        aiLoadingModelId: null,
        ...(blame ? { aiFailedModels: Array.from(new Set([...current, id])) } : {}),
      });
      const next = candidates[i + 1];
      // A network problem says nothing about the device, so a smaller model would fail the same way.
      if (!blame || !next) break;
      toast({ title: `${labelOf(id)} could not be downloaded`, description: `Trying ${labelOf(next)} instead.` });
    }
  }

  set({ ...IDLE, error: lastError });
  toast({ variant: "destructive", title: "Download failed", description: lastError });
}

/** The state of the model download, and a way to start one. Safe to use from any screen. */
export function useModelDownload() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: keys.aiDownload,
    queryFn: () => queryClient.getQueryData<ModelDownloadState>(keys.aiDownload) ?? IDLE,
    initialData: IDLE,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const start = useCallback(
    (options: StartModelDownload) => {
      if (isModelDownloadRunning() || options.candidates.length === 0) return;
      setModelDownloadRunning(true);
      toast({
        title: `Downloading ${options.labelOf(options.candidates[0])}`,
        description: "It keeps going if you open another screen.",
      });
      void runDownload(queryClient, options)
        .catch((e) => {
          queryClient.setQueryData<ModelDownloadState>(keys.aiDownload, { ...IDLE, error: errorMessage(e, "The model could not be downloaded.") });
          toast({ variant: "destructive", title: "Download failed", description: errorMessage(e, "Something went wrong.") });
        })
        .finally(() => {
          setModelDownloadRunning(false);
        });
    },
    [queryClient],
  );

  return { state: data, start };
}
