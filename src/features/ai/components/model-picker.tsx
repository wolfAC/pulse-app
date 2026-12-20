"use client";

import { ArrowDownToLine, CheckCircle2 } from "lucide-react";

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
  /** The model that is on this device, if any. */
  downloadedId?: string | null;
  disabled?: boolean;
}

/** Presentational: lists models with a fit label, download size and time estimate. */
export function ModelPicker({ recommendations, selectedId, onSelect, downloadedId, disabled }: ModelPickerProps) {
  const selected = recommendations.find((r) => r.modelId === selectedId);
  const overridden = selected && (selected.label === "works_slow" || selected.label === "not_recommended");

  return (
    <div className="space-y-3" data-cy="model-picker">
      <ul className="space-y-2" role="radiogroup" aria-label="Assistant model">
        {recommendations.map((rec) => {
          const unavailable = rec.label === "unavailable";
          const checked = rec.modelId === selectedId;
          const downloaded = !!downloadedId && (rec.model.id === downloadedId || rec.model.f32Id === downloadedId);
          return (
            <li key={rec.modelId}>
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm",
                  downloaded && !checked && "border-success/40 bg-success/5",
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
                <span className="min-w-0 flex-1 space-y-1.5">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{rec.model.label}</span>
                    <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums" data-cy="model-size">
                      {rec.model.downloadMB} MB
                    </span>
                  </span>
                  <span className="block text-xs text-muted-foreground">{rec.model.note}</span>
                  {/* Where the model is (device or not) always comes first, then how well it fits */}
                  <span className="flex flex-wrap items-center gap-2">
                    {downloaded ? (
                      <span
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 text-xs font-semibold text-success"
                        data-cy="model-status"
                        data-cy-downloaded="true"
                      >
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Downloaded
                      </span>
                    ) : (
                      <span
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-foreground/6 px-2.5 py-1 text-xs font-medium text-muted-foreground"
                        data-cy="model-status"
                        data-cy-downloaded="false"
                      >
                        <ArrowDownToLine className="size-3.5" aria-hidden="true" />
                        Not downloaded
                      </span>
                    )}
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
    </div>
  );
}
