"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

import type { LLMLoadProgress, ModelRecommendation } from "../types";
import { ModelPicker } from "./model-picker";

interface ModelSetupCardProps {
  /** Why the model cannot run here; when set, only an explanation is shown. */
  unsupportedReason: string | null;
  recommendations: ModelRecommendation[];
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
  /** The question waiting for the model, if any. */
  waitingQuestion?: string;
  onCancelWaiting?: () => void;
}

/** Presentational: consent, model choice, download progress and the start button. */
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
  waitingQuestion,
  onCancelWaiting,
}: ModelSetupCardProps) {
  if (unsupportedReason) {
    return (
      <Card data-cy="assistant-unsupported">
        <CardContent className="space-y-1 p-4 text-sm">
          <p>{unsupportedReason}</p>
          <p className="text-muted-foreground">
            Simple questions about your data, like &ldquo;How much did I spend this month?&rdquo;, still work.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-cy="assistant-load-card">
      <CardContent className="space-y-3 p-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold">Set up the on-device model</h2>
          <p className="text-xs text-muted-foreground">
            {waitingQuestion
              ? `This question needs the model: "${waitingQuestion}". `
              : "Open questions need a small AI model that runs on your device. "}
            It downloads once and then works offline. Your data never leaves this device.
          </p>
        </div>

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

        <div className="flex gap-2">
          <Button data-cy="assistant-load" disabled={isLoading || !canLoad || isChecking} onClick={onLoad}>
            {isLoading ? "Downloading…" : "Download and start"}
          </Button>
          {waitingQuestion && onCancelWaiting && (
            <Button variant="ghost" data-cy="assistant-cancel-waiting" disabled={isLoading} onClick={onCancelWaiting}>
              Not now
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
