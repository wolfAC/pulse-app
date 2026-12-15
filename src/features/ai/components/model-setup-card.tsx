"use client";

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
  onResetFailed,
}: ModelSetupCardProps) {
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
        and then works offline. Your data never leaves this device.
      </p>

      <ModelPicker
        recommendations={recommendations}
        selectedId={selectedId}
        onSelect={onSelect}
        disabled={isLoading}
      />

      {/* The two actions sit side by side, on phones too */}
      <div className="flex flex-row gap-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1 sm:flex-none"
          disabled={isChecking || isLoading}
          data-cy="check-device"
          onClick={onCheckDevice}
        >
          {isChecking ? "Checking…" : hasBenchmark ? "Check again" : "Check my device"}
        </Button>
        <Button className="flex-1 sm:flex-none" data-cy="assistant-load" disabled={isLoading || !canLoad || isChecking} onClick={onLoad}>
          {isLoading ? "Downloading…" : "Download model"}
        </Button>
      </div>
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
        <div className="space-y-1" data-cy="check-progress">
          <Progress value={Math.round((checkProgress?.progress ?? 0) * 100)} />
          <TransferLine label="Checking your device" progress={checkProgress ?? null} transfer={transfer ?? null} />
        </div>
      )}

      {isLoading && (
        <div className="space-y-1" data-cy="assistant-progress">
          <Progress value={Math.round((progress?.progress ?? 0) * 100)} />
          <TransferLine label="Downloading" progress={progress} transfer={transfer ?? null} />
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

/** One line under a progress bar: percent, network speed and time left, then the engine's own text. */
function TransferLine({
  label,
  progress,
  transfer,
}: {
  label: string;
  progress: LLMLoadProgress | null;
  transfer: TransferStats | null;
}) {
  const parts = [`${label} ${transfer?.percent ?? Math.round((progress?.progress ?? 0) * 100)}%`];
  if (transfer?.mbPerSec != null) parts.push(formatSpeed(transfer.mbPerSec));
  if (transfer?.etaSec != null) parts.push(formatEta(transfer.etaSec));
  return (
    <div className="space-y-0.5 text-xs text-muted-foreground" data-cy="transfer-line" aria-live="polite">
      <p className="font-medium text-foreground">{parts.join(" · ")}</p>
      {progress?.text && <p className="truncate">{progress.text}</p>}
    </div>
  );
}
