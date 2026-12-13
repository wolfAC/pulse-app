"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { FitLabel, ModelRecommendation } from "../types";
import { formatSeconds } from "../utils/model-recommender";

const LABEL_TEXT: Record<FitLabel, string> = {
  recommended: "Recommended for your device",
  works_slow: "Works, but slow",
  not_recommended: "Not recommended",
  untested: "Not tested yet",
  unavailable: "Not available on this device",
};

interface ModelPickerProps {
  recommendations: ModelRecommendation[];
  selectedId: string | null;
  onSelect: (modelId: string) => void;
  disabled?: boolean;
  /** True once a speed check exists, so estimates are shown. */
  hasBenchmark: boolean;
  isChecking: boolean;
  onCheckDevice: () => void;
  checkError?: string | null;
}

/** Presentational: lists models with a fit label, download size and time estimate. */
export function ModelPicker({
  recommendations,
  selectedId,
  onSelect,
  disabled,
  hasBenchmark,
  isChecking,
  onCheckDevice,
  checkError,
}: ModelPickerProps) {
  const selected = recommendations.find((r) => r.modelId === selectedId);
  const overridden = selected && (selected.label === "works_slow" || selected.label === "not_recommended");

  return (
    <div className="space-y-3" data-cy="model-picker">
      <ul className="space-y-2" role="radiogroup" aria-label="Assistant model">
        {recommendations.map((rec) => {
          const unavailable = rec.label === "unavailable";
          const checked = rec.modelId === selectedId;
          return (
            <li key={rec.modelId}>
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm",
                  checked && "border-primary bg-primary/5",
                  unavailable && "cursor-not-allowed opacity-60",
                )}
              >
                <input
                  type="radio"
                  name="assistant-model"
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                  checked={checked}
                  disabled={disabled || unavailable}
                  data-cy="model-option"
                  data-cy-model={rec.model.id}
                  data-cy-label={rec.label}
                  onChange={() => onSelect(rec.modelId)}
                />
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{rec.model.label}</span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-xs",
                        rec.label === "recommended" && "bg-primary/15 text-primary",
                        rec.label === "works_slow" && "bg-amber-500/15 text-amber-600",
                        rec.label === "not_recommended" && "bg-destructive/15 text-destructive",
                        (rec.label === "untested" || rec.label === "unavailable") && "bg-muted text-muted-foreground",
                      )}
                      data-cy="model-fit"
                    >
                      {LABEL_TEXT[rec.label]}
                    </span>
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    About {rec.model.downloadMB} MB download · {rec.model.note}
                  </span>
                  {rec.estimate && (
                    <span className="block text-xs" data-cy="model-estimate">
                      First words in {formatSeconds(rec.estimate.firstWordSec)}; a full answer in{" "}
                      {formatSeconds(rec.estimate.totalSec)}
                      {rec.estimate.measured ? "" : " (estimate)"}.
                    </span>
                  )}
                  {rec.reasons.map((reason) => (
                    <span key={reason} className="block text-xs text-muted-foreground">
                      {reason}
                    </span>
                  ))}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {overridden && (
        <p className="text-xs text-amber-600" data-cy="model-override-warning">
          This model is slower than recommended on your device. Answers may take a long time, and the app may
          run out of memory.
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          disabled={isChecking || disabled}
          data-cy="check-device"
          onClick={onCheckDevice}
        >
          {isChecking ? "Checking…" : hasBenchmark ? "Check again" : "Check my device"}
        </Button>
        <span className="min-w-0 text-xs text-muted-foreground">
          {hasBenchmark
            ? "Times are based on a speed check on this device."
            : "Downloads the smallest model (about 400 MB) and measures its speed to estimate answer times."}
        </span>
      </div>
      {checkError && (
        <p className="text-xs text-destructive" data-cy="check-device-error">
          {checkError}
        </p>
      )}
    </div>
  );
}
