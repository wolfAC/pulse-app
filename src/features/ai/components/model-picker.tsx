"use client";

import { Cpu } from "lucide-react";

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
      <ul role="radiogroup" aria-label="Assistant model">
        {recommendations.map((rec) => {
          const unavailable = rec.label === "unavailable";
          const checked = rec.modelId === selectedId;
          const downloaded = !!downloadedId && (rec.model.id === downloadedId || rec.model.f32Id === downloadedId);
          return (
            <li key={rec.modelId}>
              <label className={cn("relative flex items-start gap-3.5 border-b border-border py-3 has-focus-visible:outline-2", unavailable && "opacity-60")}>
                <Cpu aria-hidden="true" className="mt-1 size-5.5 shrink-0 text-muted-foreground" />
                {/* Unseen but on top, so the whole row is the radio. */}
                <input
                  type="radio"
                  name="assistant-model"
                  className="absolute inset-0 z-1 m-0 cursor-pointer appearance-none disabled:cursor-not-allowed"
                  checked={checked}
                  disabled={disabled || unavailable}
                  data-cy="model-option"
                  data-cy-model={rec.model.id}
                  data-cy-label={rec.label}
                  onChange={() => onSelect(rec.modelId)}
                  // A chosen model that is not on the device yet: tapping it again asks for the download again.
                  onClick={() => checked && !downloaded && onSelect(rec.modelId)}
                />
                <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-muted-foreground">
                  <span className="block text-[1.0625rem] font-semibold text-foreground">{rec.model.label}</span>
                  <span className="block">{rec.model.note}</span>
                  <span className="block">
                    <span data-cy="model-size">{rec.model.downloadMB} MB</span>.{" "}
                    <span data-cy="model-status" data-cy-downloaded={downloaded}>{downloaded ? "Downloaded" : "Not downloaded"}</span>.{" "}
                    <span data-cy="model-fit">{LABEL_TEXT[rec.label]}</span>
                  </span>
                  {rec.estimate && (
                    <span className="block" data-cy="model-estimate">
                      First words in {formatSeconds(rec.estimate.firstWordSec)}; a full answer in {formatSeconds(rec.estimate.totalSec)}
                      {rec.estimate.measured ? "" : " (estimate)"}.
                    </span>
                  )}
                  {rec.reasons.map((reason) => (
                    <span key={reason} className="block">{reason}</span>
                  ))}
                </span>
                <span className="shrink-0 self-center text-[1.1875rem] font-bold tracking-[-0.03em]" aria-hidden="true">
                  {downloaded ? checked && "In use" : !unavailable && "Get"}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {overridden && (
        <p className="text-[0.9375rem] font-semibold text-destructive" data-cy="model-override-warning">
          This model is slower than recommended on your device. Answers may take a long time, and the app may
          run out of memory.
        </p>
      )}
    </div>
  );
}
