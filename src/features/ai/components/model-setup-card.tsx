"use client";

import { Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

import { formatEta, formatSpeed, type TransferStats } from "../hooks/use-transfer-speed";
import type { LLMLoadProgress, ModelRecommendation } from "../types";
import { ModelPicker } from "./model-picker";

interface ModelSetupCardProps {
  /** Why the model cannot run here; when set, only an explanation is shown. */
  unsupportedReason: string | null;
  recommendations: ModelRecommendation[];
  /** The model the person chose, or null when none is chosen yet. */
  selectedId: string | null;
  onSelect: (modelId: string) => void;
  hasBenchmark: boolean;
  isChecking: boolean;
  /** Progress of the device check while `isChecking`. */
  checkProgress?: LLMLoadProgress | null;
  /** Download speed for whichever transfer (check or download) is running. */
  transfer?: TransferStats | null;
  onCheckDevice: () => void;
  checkError: string | null;
  isLoading: boolean;
  progress: LLMLoadProgress | null;
  canLoad: boolean;
  onLoad: () => void;
  loadError: string | null;
  /** The chosen model is already on this device. */
  isDownloaded: boolean;
  /** The model that is on this device, if any (may differ from the chosen one). */
  downloadedId?: string | null;
  onDelete: () => void;
  isDeleting: boolean;
  /** Set when a model is locked because it failed before; clears that so it can be tried again. */
  onResetFailed?: () => void;
}

/** Presentational: model choice, device check and download. Lives in Settings. */
export function ModelSetupCard({
  unsupportedReason,
  recommendations,
  selectedId,
  onSelect,
  hasBenchmark,
  isChecking,
  checkProgress,
  transfer,
  onCheckDevice,
  checkError,
  isLoading,
  progress,
  canLoad,
  onLoad,
  loadError,
  isDownloaded,
  downloadedId,
  onDelete,
  isDeleting,
  onResetFailed,
}: ModelSetupCardProps) {
  const downloading = recommendations.find((r) => r.modelId === selectedId || r.model.id === selectedId)?.model;
  const downloadLabel = downloading?.label ?? null;
  const downloadMB = downloading?.downloadMB ?? null;

  if (unsupportedReason) {
    return (
      <div className="space-y-1 text-sm" data-cy="assistant-unsupported">
        <p>{unsupportedReason}</p>
        <p className="text-muted-foreground">
          Simple questions about your data, like &ldquo;How much did I spend this month?&rdquo;, still work.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3" data-cy="assistant-load-card">
      <p className="text-xs text-muted-foreground">
        Open questions need a small AI model that runs on your device. Choose one, then download it. It downloads once
        and then works offline, so use Wi-Fi. Your data never leaves this device.
      </p>

      <ModelPicker
        recommendations={recommendations}
        selectedId={selectedId}
        onSelect={onSelect}
        downloadedId={downloadedId}
        disabled={isLoading}
      />

      {/* One action at a time: check the device, then download, then (once it is on the device) delete. */}
      {!isChecking && !isLoading && isDownloaded && (
          <Button
            type="button"
            variant="destructive"
            className="h-11 w-full bg-destructive text-white hover:bg-destructive/90"
            disabled={isDeleting}
            data-cy="assistant-delete-model"
            onClick={onDelete}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            {isDeleting ? "Deleting…" : "Delete model"}
          </Button>
      )}
      {!isChecking && !isLoading && !isDownloaded && (!hasBenchmark && !checkError ? (
        <Button type="button" className="h-11 w-full" data-cy="check-device" onClick={onCheckDevice}>
          Check my device
        </Button>
      ) : (
        <Button type="button" className="h-11 w-full" data-cy="assistant-load" disabled={!canLoad} onClick={onLoad}>
          Download model
        </Button>
      ))}
      {checkError && (
        <p className="text-xs text-destructive" data-cy="check-device-error">
          {checkError}
        </p>
      )}

      {onResetFailed && (
        <div className="flex flex-col gap-2 rounded-xl border border-dashed p-3 text-xs text-muted-foreground" data-cy="reset-failed-models">
          <p>
            Some models are locked because they failed to load before, for example if the app was closed while
            one was loading. If that was a one-off, you can try them again.
          </p>
          <Button type="button" variant="outline" className="w-full sm:w-auto" disabled={isLoading} data-cy="reset-failed-models-button" onClick={onResetFailed}>
            Unlock models
          </Button>
        </div>
      )}

      {isChecking && (
        <div data-cy="check-progress">
          <TransferPanel title="Checking your device" hint="This runs once and takes a moment." progress={checkProgress ?? null} transfer={transfer ?? null} />
        </div>
      )}

      {isLoading && (
        <div data-cy="assistant-progress">
          <TransferPanel
            title={`Downloading ${downloadLabel ?? "model"}`}
            hint="Keep this screen open until it finishes."
            progress={progress}
            transfer={transfer ?? null}
            totalMB={downloadMB}
          />
        </div>
      )}

      {loadError && (
        <p className="text-sm text-destructive" data-cy="assistant-error">
          {loadError}
        </p>
      )}

      {!selectedId && (
        <p className="text-xs text-muted-foreground" data-cy="assistant-no-model-hint">
          No model is chosen yet. Pick one above.
        </p>
      )}
    </div>
  );
}

/**
 * One panel for a running check or download: what is happening, the percent,
 * a bar, then size and speed. The engine's own status text is jargon
 * ("Fetching param cache[17/30]"), so it is left out.
 */
export function TransferPanel({
  title,
  hint,
  progress,
  transfer,
  totalMB,
}: {
  title: string;
  hint: string;
  progress: LLMLoadProgress | null;
  transfer: TransferStats | null;
  totalMB?: number | null;
}) {
  const percent = transfer?.percent ?? Math.round((progress?.progress ?? 0) * 100);
  const doneMB = totalMB != null ? Math.min(totalMB, Math.round((totalMB * percent) / 100)) : null;
  const pace = [transfer?.mbPerSec != null ? formatSpeed(transfer.mbPerSec) : null, transfer?.etaSec != null ? formatEta(transfer.etaSec) : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="space-y-3 rounded-2xl bg-foreground/4 p-4" role="status" aria-live="polite" data-cy="transfer-line">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary-emphasis">
          <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        <span className="text-2xl font-bold tracking-tight tabular-nums">{percent}%</span>
      </div>
      <Progress className="h-2.5" value={percent} aria-label={title} />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
        <span>{doneMB != null && totalMB != null ? `${doneMB} MB of ${totalMB} MB` : ""}</span>
        {pace && <span>{pace}</span>}
      </div>
    </div>
  );
}
