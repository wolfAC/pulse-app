"use client";

import { Mic } from "lucide-react";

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
    <ul role="radiogroup" aria-label="Voice model" data-cy="voice-model-picker">
      {models.map((model) => {
        const checked = model.id === selectedId;
        const downloaded = downloadedIds.includes(model.id);
        const fit = voiceFit(benchmarks[model.id]);
        return (
          <li key={model.id} data-cy={`voice-model-${model.id}`} data-cy-state={checked && downloaded ? "in-use" : downloaded ? "downloaded" : "not-downloaded"}>
            <label className={cn("relative flex items-start gap-3.5 border-b border-border py-3 has-focus-visible:outline-2", disabled && "opacity-60")}>
              <Mic aria-hidden="true" className="mt-1 size-5.5 shrink-0 text-muted-foreground" />
              {/* Unseen but on top, so the whole row is the radio. */}
              <input
                type="radio"
                name="voice-model"
                className="absolute inset-0 z-1 m-0 cursor-pointer appearance-none disabled:cursor-not-allowed"
                checked={checked}
                disabled={disabled}
                data-cy="voice-model-option"
                data-cy-model={model.id}
                onChange={() => onSelect(model)}
                // A chosen model that is not on the device yet: tapping it again asks for the download again.
                onClick={() => checked && !downloaded && onSelect(model)}
              />
              <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-muted-foreground">
                <span className="block text-[1.0625rem] font-semibold text-foreground">
                  {model.label}, <span className="capitalize" data-cy="voice-model-tier">{model.tier}</span>
                </span>
                <span className="block">{model.note}</span>
                <span className="block">
                  {model.downloadMB} MB.{" "}
                  <span data-cy="voice-model-status" data-cy-downloaded={downloaded}>{downloaded ? (checked ? "In use" : "Downloaded") : "Not downloaded"}</span>.{" "}
                  <span data-cy="voice-model-fit" data-cy-fit={fit}>{VOICE_FIT_TEXT[fit]}</span>
                </span>
              </span>
              <span className="shrink-0 self-center text-[1.1875rem] font-bold tracking-[-0.03em]" aria-hidden="true">
                {!downloaded && "Get"}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
