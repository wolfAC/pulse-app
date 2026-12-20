"use client";

import { useEffect, useRef, useState } from "react";

import { collectCandidates, candidateSignature, FOCUS_SIZE } from "@/features/insights/utils/focus";
import { usePrefs } from "@/lib/prefs/usePrefs";

import { useSaveAIFocus, useSaveAINarrative } from "./mutations";
import { useAIFocus, useAINarratives } from "./queries";
import { isFocusFresh, isNarrativeFresh, NARRATIVE_DOMAINS, useNarrativeGenerator } from "./use-narrative-generator";
import { useModelRecovery } from "./use-model-recovery";
import { useLLM } from "./use-llm";
import { buildSummaryContext, type AnalyticsInput } from "../utils/ai-context";
import { toLocalDate } from "../utils/transaction-draft";

interface Options {
  email: string | undefined;
  analytics: AnalyticsInput | null | undefined;
}

/**
 * Lets the dashboard write its AI summaries on request. It never loads a model by itself: the
 * person taps a button, and only if the model chosen in Settings is already on this device. The
 * model is loaded, writes what is out of date, and is unloaded again.
 */
export function useDashboardSummaries({ email, analytics }: Options) {
  const modelId = usePrefs((p) => p.aiModelId).data ?? null;
  const downloadedId = usePrefs((p) => p.aiDownloadedModelId).data ?? null;
  const currency = usePrefs((p) => p.currency).data;
  const recovery = useModelRecovery();
  const llm = useLLM({ onLoadStart: recovery.onLoadStart, onLoadSuccess: recovery.onLoadSuccess, onLoadError: recovery.onLoadError });
  const { narratives } = useAINarratives(email);
  const { focus } = useAIFocus(email);
  const saveNarrative = useSaveAINarrative();
  const saveFocus = useSaveAIFocus();
  const [running, setRunning] = useState(false);
  /** The day and set of insights a finished run covered; the button stays away until one of them changes. */
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const runKey = useRef<string | null>(null);

  const { idle } = useNarrativeGenerator({
    llm,
    analytics,
    email,
    narratives,
    focus,
    blocked: !running,
    currency,
    save: (input) => saveNarrative.mutateAsync(input),
    saveFocus: (input) => saveFocus.mutateAsync(input),
  });

  const candidates = collectCandidates(analytics);
  const staleSummary = NARRATIVE_DOMAINS.some((d) => !isNarrativeFresh(narratives[d]) && buildSummaryContext(d, analytics).hasData);
  const staleFocus = candidates.length > FOCUS_SIZE && !isFocusFresh(focus, candidateSignature(candidates));
  const key = `${toLocalDate(new Date())}|${candidateSignature(candidates)}`;
  const hasWork = !!analytics && (staleSummary || staleFocus) && doneKey !== key;
  // Only a model already on this device: tapping the button must never start a large download.
  const modelOnDevice = !!modelId && downloadedId === modelId;

  const { status, load, unload } = llm;
  useEffect(() => {
    if (!running) return;
    if (status === "ready" && idle) {
      void unload();
      setDoneKey(runKey.current);
      setRunning(false);
    } else if (status === "error" || status === "unsupported") {
      setRunning(false);
    }
  }, [running, status, idle, unload]);

  return {
    /** Show the button: there is something to write, a model is chosen and on this device. */
    available: modelOnDevice && hasWork && status !== "unsupported",
    running,
    /** "loading" while the model starts, "writing" once it is working. */
    phase: status === "loading" ? ("loading" as const) : ("writing" as const),
    failed: status === "error",
    start: () => {
      if (!modelId || running) return;
      runKey.current = key;
      setRunning(true);
      void load(modelId);
    },
  };
}
