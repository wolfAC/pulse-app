"use client";

import { useMemo, useState } from "react";

import { SettingsSection } from "@/features/settings/components/settings-ui";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import { LLM_MODELS } from "../constants";
import { deleteOtherModels } from "../engines";
import { useDeviceBenchmark } from "../hooks/use-device-benchmark";
import { useLLM } from "../hooks/use-llm";
import { NOT_THE_DEVICES_FAULT, useModelRecovery } from "../hooks/use-model-recovery";
import { useTransferSpeed } from "../hooks/use-transfer-speed";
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

  const labelOf = (id: string) => LLM_MODELS.find((m) => m.id === id || m.f32Id === id)?.label ?? "Model";
  const isSame = (a: string, b: string) => labelOf(a) === labelOf(b);

  // Smaller models that fit this device, best first. Tried when the chosen one cannot be downloaded.
  const fallbackIds = (failedId: string): string[] => {
    const failed = recommendations.find((r) => r.modelId === failedId);
    if (!failed) return [];
    return recommendations
      .filter((r) => r.label !== "unavailable" && r.model.paramsB < failed.model.paramsB)
      .sort((x, y) => y.model.paramsB - x.model.paramsB)
      .map((r) => r.modelId);
  };

  // A download is a load followed by a release. If the chosen model cannot be downloaded, the next
  // smaller one is tried. Whichever succeeds becomes the model in use and every other downloaded
  // model is deleted, so only one stays on the device.
  const [downloading, setDownloading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const download = async () => {
    if (!modelId || downloading) return;
    setDownloading(true);
    setDownloadingId(modelId);
    try {
      const queue = [modelId];
      let result = await llm.load(modelId);
      while (!result.ok && !NOT_THE_DEVICES_FAULT.test(result.message)) {
        const next = fallbackIds(queue[queue.length - 1]).find((id) => !queue.some((q) => isSame(q, id)));
        if (!next) break;
        queue.push(next);
        toast({
          title: `${labelOf(queue[queue.length - 2])} could not be downloaded`,
          description: `Trying ${labelOf(next)} instead.`,
        });
        setDownloadingId(next);
        result = await llm.load(next);
      }
      if (!result.ok) {
        toast({ variant: "destructive", title: "Download failed", description: result.message });
        return;
      }
      const used = queue[queue.length - 1];
      if (used !== modelId) await updatePrefs.mutateAsync({ aiModelId: used });
      await deleteOtherModels(used).catch(() => undefined);
      await llm.unload();
      toast({
        title: used === modelId ? "Model downloaded" : `${labelOf(used)} downloaded`,
        description:
          used === modelId
            ? "The assistant can use it now, even offline. Other models were removed."
            : `${labelOf(modelId)} failed, so ${labelOf(used)} is now used. Other models were removed.`,
      });
    } finally {
      setDownloading(false);
      setDownloadingId(null);
    }
  };

  // The check downloads the smallest model; a download is of the model being fetched.
  const checking = device.status === "running";
  const sizeMB = downloadingId
    ? (LLM_MODELS.find((m) => m.id === downloadingId || m.f32Id === downloadingId)?.downloadMB ?? null)
    : checking
      ? [...LLM_MODELS].sort((a, b) => a.paramsB - b.paramsB)[0].downloadMB
      : null;
  const transfer = useTransferSpeed(checking ? device.progress : llm.status === "loading" ? llm.progress : null, sizeMB);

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
          isChecking={checking}
          checkProgress={device.progress}
          transfer={transfer}
          onCheckDevice={() => void device.run(LLM_MODELS)}
          checkError={device.error}
          isLoading={downloading || llm.status === "loading"}
          progress={llm.progress}
          canLoad={canLoad}
          onLoad={() => void download()}
          onResetFailed={recovery.failedModelIds.length > 0
              ? () => {
                  recovery.clearFailed();
                  toast({ title: "Models unlocked", description: "You can choose any model that fits this device again." });
                }
              : undefined}
          loadError={llm.error}
        />
      </div>
    </SettingsSection>
  );
}
