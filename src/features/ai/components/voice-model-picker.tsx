"use client";

import { ArrowDownToLine, CheckCircle2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import type { SttModelOption } from "../constants";
import { VOICE_FIT_TEXT, voiceFit } from "../utils/voice-fit";

interface VoiceModelPickerProps {
  models: SttModelOption[];
  selectedId: string;
  downloadedIds: string[];
  /** Milliseconds each model took on the device check; a model without one shows "Not tested yet". */
  benchmarks: Record<string, number>;
  onSelect: (model: SttModelOption) => void;
  disabled?: boolean;
}

/** Presentational: lists the voice models with size tier, download size, whether each is on this device and how quick it is here. */
export function VoiceModelPicker({ models, selectedId, downloadedIds, benchmarks, onSelect, disabled }: VoiceModelPickerProps) {
  return (
    <ul className="space-y-2" role="radiogroup" aria-label="Voice model" data-cy="voice-model-picker">
      {models.map((model) => {
        const checked = model.id === selectedId;
        const downloaded = downloadedIds.includes(model.id);
        const fit = voiceFit(benchmarks[model.id]);
        return (
          <li key={model.id} data-cy={`voice-model-${model.id}`} data-cy-state={checked && downloaded ? "in-use" : downloaded ? "downloaded" : "not-downloaded"}>
            <label
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm",
                downloaded && !checked && "border-success/40 bg-success/5",
                checked && "border-primary bg-primary/5",
                disabled && "cursor-not-allowed opacity-70",
              )}
            >
              <input
                type="radio"
                name="voice-model"
                className="mt-0.5 size-4 shrink-0 accent-primary"
                checked={checked}
                disabled={disabled}
                data-cy="voice-model-option"
                data-cy-model={model.id}
                onChange={() => onSelect(model)}
              />
              <span className="min-w-0 flex-1 space-y-1.5">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    {model.label}
                    <Badge variant="outline" className="capitalize" data-cy="voice-model-tier">
                      {model.tier}
                    </Badge>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">{model.downloadMB} MB</span>
                </span>
                <span className="block text-xs text-muted-foreground">{model.note}</span>
                <span className="flex flex-wrap items-center gap-2">
                  {downloaded ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 text-xs font-semibold text-success" data-cy="voice-model-status" data-cy-downloaded="true">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      {checked ? "In use" : "Downloaded"}
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-foreground/6 px-2.5 py-1 text-xs font-medium text-muted-foreground" data-cy="voice-model-status" data-cy-downloaded="false">
                      <ArrowDownToLine className="size-3.5" aria-hidden="true" />
                      Not downloaded
                    </span>
                  )}
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-xs",
                      fit === "recommended" && "bg-primary/15 text-primary",
                      fit === "works_slow" && "bg-amber-500/15 text-amber-600",
                      fit === "not_recommended" && "bg-destructive/15 text-destructive",
                      fit === "untested" && "bg-muted text-muted-foreground",
                    )}
                    data-cy="voice-model-fit"
                    data-cy-fit={fit}
                  >
                    {VOICE_FIT_TEXT[fit]}
                  </span>
                </span>
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
