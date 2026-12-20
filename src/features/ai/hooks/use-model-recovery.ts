"use client";

import { useCallback, useEffect, useRef } from "react";

import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { prefsRepo } from "@/repositories/prefsRepo";

import { errorMessage } from "../utils/error-message";
import { isModelDownloadRunning } from "../utils/download-guard";

/** Errors that say nothing about what the device can run (flaky network, user cancel). */
export const NOT_THE_DEVICES_FAULT = /network|fetch|offline|timeout|abort|cancel/i;

const unique = (ids: string[]) => Array.from(new Set(ids));

/**
 * Crash recovery for model loads. A marker is saved before loading and cleared on success.
 * If the app was killed mid-load (usually out of memory), the marker is still there on the
 * next start, so that model is recorded as failed and the recommender stops offering it
 * (and larger ones).
 */
export function useModelRecovery() {
  const loadingId = usePrefs((p) => p.aiLoadingModelId);
  const failed = usePrefs((p) => p.aiFailedModels);
  const updatePrefs = useUpdatePrefs();
  const checkedRef = useRef(false);

  // Runs once per page visit, before this visit starts any load of its own.
  useEffect(() => {
    if (checkedRef.current || loadingId.isPending) return;
    checkedRef.current = true;
    // A download that is still running (started on another screen) owns the marker; it is not a crash.
    if (isModelDownloadRunning()) return;
    const crashed = loadingId.data;
    if (!crashed) return;
    updatePrefs.mutate({
      aiLoadingModelId: null,
      aiFailedModels: unique([...(failed.data ?? []), crashed]),
    });
  }, [loadingId.isPending, loadingId.data, failed.data, updatePrefs]);

  const onLoadStart = useCallback(async (modelId: string) => {
    checkedRef.current = true;
    // Written straight to storage so it is on disk before the (possibly fatal) load begins.
    await prefsRepo.updatePrefs({ aiLoadingModelId: modelId });
  }, []);

  // A model that loaded is on this device, so it counts as downloaded.
  const onLoadSuccess = useCallback(async (modelId: string) => {
    await updatePrefs.mutateAsync({ aiLoadingModelId: null, aiDownloadedModelId: modelId });
  }, [updatePrefs]);

  const onLoadError = useCallback(
    async (modelId: string, error: unknown) => {
      const message = errorMessage(error, String(error));
      const blame = !NOT_THE_DEVICES_FAULT.test(message);
      await updatePrefs.mutateAsync({
        aiLoadingModelId: null,
        ...(blame ? { aiFailedModels: unique([...(failed.data ?? []), modelId]) } : {}),
      });
    },
    [failed.data, updatePrefs],
  );

  const clearFailed = useCallback(() => updatePrefs.mutate({ aiFailedModels: [] }), [updatePrefs]);

  return { failedModelIds: failed.data ?? [], onLoadStart, onLoadSuccess, onLoadError, clearFailed };
}
