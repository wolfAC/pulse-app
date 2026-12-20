"use client";

import { Cpu } from "lucide-react";
import { useMemo, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SettingsSection } from "@/features/settings/components/settings-ui";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import { LLM_MODELS } from "../constants";
import { deleteAllModels } from "../engines";
import { useDeviceBenchmark } from "../hooks/use-device-benchmark";
import { useLLM } from "../hooks/use-llm";
import { useModelRecovery } from "../hooks/use-model-recovery";
import { useModelDownload } from "../hooks/use-model-download";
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
  const downloadedId = usePrefs((p) => p.aiDownloadedModelId).data ?? null;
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

  const labelOf = (id: string) => LLM_MODELS.find((m) => m.id === id || m.f32Id === id)?.label ?? "Model";
  const isSame = (a: string, b: string) => labelOf(a) === labelOf(b);
  const isDownloaded = (id: string) => !!downloadedId && isSame(downloadedId, id);

  // A model that is not on the device yet is chosen first, then the person is asked to download it.
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const select = async (next: string) => {
    try {
      await updatePrefs.mutateAsync({ aiModelId: next });
      if (isDownloaded(next)) {
        toast({ title: "Model selected", description: `${labelOf(next)} will be used by the assistant.` });
      } else {
        setConfirmId(next);
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Couldn't save the model choice",
        description: error instanceof Error ? error.message : "Something went wrong.",
      });
    }
  };

  // Smaller models that fit this device, best first. Tried when the chosen one cannot be downloaded.
  const fallbackIds = (failedId: string): string[] => {
    const failed = recommendations.find((r) => r.modelId === failedId);
    if (!failed) return [];
    return recommendations
      .filter((r) => r.label !== "unavailable" && r.model.paramsB < failed.model.paramsB)
      .sort((x, y) => y.model.paramsB - x.model.paramsB)
      .map((r) => r.modelId);
  };

  // A download is a load followed by a release, and it runs in the background: leaving Settings does
  // not stop it. If the chosen model cannot be downloaded, the next smaller one that fits is tried.
  // Whichever succeeds becomes the model in use and every other downloaded model is deleted.
  const modelDownload = useModelDownload();
  const downloading = modelDownload.state.status === "downloading";
  const downloadingId = modelDownload.state.modelId;
  const download = (target: string | null = modelId) => {
    if (!target || downloading) return;
    const candidates = [target];
    for (let next = fallbackIds(target).find((id) => !candidates.some((c) => isSame(c, id))); next; ) {
      candidates.push(next);
      next = fallbackIds(next).find((id) => !candidates.some((c) => isSame(c, id)));
    }
    modelDownload.start({ candidates, labelOf });
  };

  // Delete the downloaded model from this device (asks first).
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const removeModel = async () => {
    setDeleting(true);
    try {
      await llm.unload().catch(() => undefined);
      await deleteAllModels();
      await updatePrefs.mutateAsync({ aiDownloadedModelId: null });
      toast({ title: "Model deleted", description: "The space is free again. You can download a model any time." });
      setConfirmDelete(false);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Couldn't delete the model",
        description: error instanceof Error ? error.message : "Something went wrong.",
      });
    } finally {
      setDeleting(false);
    }
  };

  // The check downloads the smallest model; a download is of the model being fetched.
  const checking = device.status === "running";
  const sizeMB = downloadingId
    ? (LLM_MODELS.find((m) => m.id === downloadingId || m.f32Id === downloadingId)?.downloadMB ?? null)
    : checking
      ? [...LLM_MODELS].sort((a, b) => a.paramsB - b.paramsB)[0].downloadMB
      : null;
  const transfer = useTransferSpeed(checking ? device.progress : downloading ? modelDownload.state.progress : null, sizeMB);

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
          isLoading={downloading}
          progress={modelDownload.state.progress}
          canLoad={canLoad}
          onLoad={() => void download()}
          isDownloaded={!!modelId && isDownloaded(modelId)}
          downloadedId={downloadedId}
          onDelete={() => setConfirmDelete(true)}
          isDeleting={deleting}
          onResetFailed={recovery.failedModelIds.length > 0
              ? () => {
                  recovery.clearFailed();
                  toast({ title: "Models unlocked", description: "You can choose any model that fits this device again." });
                }
              : undefined}
          loadError={modelDownload.state.error}
        />
      </div>
      <AlertDialog open={confirmDelete} onOpenChange={(open) => !deleting && setConfirmDelete(open)}>
        <AlertDialogContent data-cy="model-delete-confirm">
          <AlertDialogHeader icon={Cpu}>
            <AlertDialogTitle>Delete {modelId ? labelOf(modelId) : "the model"}?</AlertDialogTitle>
            <AlertDialogDescription>
              It frees about {LLM_MODELS.find((m) => m.id === modelId || m.f32Id === modelId)?.downloadMB ?? "?"} MB. The assistant
              can't answer open questions until you download a model again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting} data-cy="model-delete-cancel">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
              data-cy="model-delete-confirm-button"
              onClick={(e) => {
                e.preventDefault();
                void removeModel();
              }}
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={confirmId !== null} onOpenChange={(open) => !open && setConfirmId(null)}>
        <AlertDialogContent data-cy="model-download-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Download {confirmId ? labelOf(confirmId) : "the model"} first?</AlertDialogTitle>
            <AlertDialogDescription>
              This model has to be downloaded before the assistant can use it
              {confirmId ? ` (about ${LLM_MODELS.find((m) => m.id === confirmId || m.f32Id === confirmId)?.downloadMB ?? "?"} MB)` : ""}.
              It downloads once and then works offline. Use Wi-Fi if you can.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-cy="model-download-cancel">Not now</AlertDialogCancel>
            <AlertDialogAction
              data-cy="model-download-confirm-button"
              onClick={() => {
                const id = confirmId;
                setConfirmId(null);
                void download(id);
              }}
            >
              Download
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsSection>
  );
}
