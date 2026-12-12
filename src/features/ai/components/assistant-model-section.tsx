"use client";

import { useEffect, useMemo, useRef } from "react";

import { SettingsSection } from "@/features/settings/components/settings-ui";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import { LLM_MODELS } from "../constants";
import { useDeviceBenchmark } from "../hooks/use-device-benchmark";
import { useLLM } from "../hooks/use-llm";
import { useModelRecovery } from "../hooks/use-model-recovery";
import { recommendModels } from "../utils/model-recommender";
import { ModelSetupCard } from "./model-setup-card";

/**
 * Settings: choose the on-device assistant model, check this device and download the model.
 * Choosing saves the model in device prefs; the assistant page loads it when a question needs it.
 * The download loads the model once and frees it again, so Settings does not hold memory.
 */
export function AssistantModelSection({ id }: { id?: string }) {
  const modelId = usePrefs((p) => p.aiModelId).data ?? null;
  const updatePrefs = useUpdatePrefs();
  const recovery = useModelRecovery();
  const llm = useLLM({
    onLoadStart: recovery.onLoadStart,
    onLoadSuccess: recovery.onLoadSuccess,
    onLoadError: recovery.onLoadError,
  });
  const device = useDeviceBenchmark();

  const recommendations = useMemo(
    () =>
      device.signals
        ? recommendModels(device.signals, device.benchmark, LLM_MODELS, { failedModelIds: recovery.failedModelIds })
        : [],
    [device.signals, device.benchmark, recovery.failedModelIds],
  );
  const canLoad = recommendations.some((r) => r.modelId === modelId && r.label !== "unavailable");

  const select = async (next: string) => {
    try {
      await updatePrefs.mutateAsync({ aiModelId: next });
      const label = LLM_MODELS.find((m) => m.id === next || m.f32Id === next)?.label ?? "Model";
      toast({ title: "Model selected", description: `${label} will be used by the assistant.` });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Couldn't save the model choice",
        description: error instanceof Error ? error.message : "Something went wrong.",
      });
    }
  };

  // A download is a load followed by a release. Report how it ended, then free the memory.
  const downloading = useRef(false);
  const { status, error: loadError, unload } = llm;
  useEffect(() => {
    if (!downloading.current) return;
    if (status === "ready") {
      downloading.current = false;
      toast({ title: "Model downloaded", description: "The assistant can use it now, even offline." });
      void unload();
    } else if (status === "error") {
      downloading.current = false;
      toast({ variant: "destructive", title: "Download failed", description: loadError ?? "The model could not be loaded." });
    }
  }, [status, loadError, unload]);

  const download = () => {
    if (!modelId) return;
    downloading.current = true;
    void llm.load(modelId);
  };

  return (
    <SettingsSection
      id={id}
      title="Assistant model"
      description="Choose the on-device model the assistant uses and download it."
    >
      <div className="space-y-3">
        <ModelSetupCard
          unsupportedReason={llm.status === "unsupported" ? llm.unsupportedReason : null}
          recommendations={recommendations}
          selectedId={modelId}
          onSelect={(next) => void select(next)}
          hasBenchmark={!!device.benchmark}
          isChecking={device.status === "running"}
          onCheckDevice={() => void device.run(LLM_MODELS)}
          checkError={device.error}
          isLoading={llm.status === "loading"}
          progress={llm.progress}
          canLoad={canLoad}
          onLoad={download}
          loadError={llm.error}
        />
      </div>
    </SettingsSection>
  );
}
