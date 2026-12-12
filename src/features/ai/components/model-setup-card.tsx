"use client";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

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
  onCheckDevice: () => void;
  checkError: string | null;
  isLoading: boolean;
  progress: LLMLoadProgress | null;
  canLoad: boolean;
  onLoad: () => void;
  loadError: string | null;
}

/** Presentational: model choice, device check and download. Lives in Settings. */
export function ModelSetupCard({
  unsupportedReason,
  recommendations,
  selectedId,
  onSelect,
  hasBenchmark,
  isChecking,
  onCheckDevice,
  checkError,
  isLoading,
  progress,
  canLoad,
  onLoad,
  loadError,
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
        hasBenchmark={hasBenchmark}
        isChecking={isChecking}
        onCheckDevice={onCheckDevice}
        checkError={checkError}
      />

      {isLoading && (
        <div className="space-y-1" data-cy="assistant-progress">
          <Progress value={Math.round((progress?.progress ?? 0) * 100)} />
          <p className="text-xs text-muted-foreground">{progress?.text}</p>
        </div>
      )}

      {loadError && (
        <p className="text-sm text-destructive" data-cy="assistant-error">
          {loadError}
        </p>
      )}

      <Button data-cy="assistant-load" disabled={isLoading || !canLoad || isChecking} onClick={onLoad}>
        {isLoading ? "Downloading…" : "Download model"}
      </Button>
      {!selectedId && (
        <p className="text-xs text-muted-foreground" data-cy="assistant-no-model-hint">
          No model is chosen yet. Pick one above.
        </p>
      )}
    </div>
  );
}
