"use client";

import { useCallback, useEffect, useState } from "react";

import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import { BENCHMARK_MAX_TOKENS, BENCHMARK_PROMPT } from "../constants";
import { createEngine, hasTestEngine } from "../engines";
import type { BenchmarkResult, DeviceSignals, LLMModelOption, LLMStats } from "../types";
import { collectDeviceSignals } from "../utils/device-capabilities";
import { errorMessage } from "../utils/error-message";

export type BenchmarkStatus = "idle" | "running" | "error";

/**
 * Device signals plus the quick speed check. The result is saved in device prefs (it is about
 * this device, so it is not synced) and re-run on demand.
 */
export function useDeviceBenchmark() {
  const stored = usePrefs((p) => p.aiBenchmark);
  const updatePrefs = useUpdatePrefs();
  const [signals, setSignals] = useState<DeviceSignals | null>(null);
  const [status, setStatus] = useState<BenchmarkStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void collectDeviceSignals({ assumeGpu: hasTestEngine() }).then((s) => {
      if (!cancelled) setSignals(s);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Loads the smallest model, generates a short answer and records the speed the engine reports. */
  const run = useCallback(
    async (models: LLMModelOption[]) => {
      if (!signals) return;
      const model = [...models].sort((a, b) => a.paramsB - b.paramsB)[0];
      const modelId = signals.gpu.shaderF16 ? model.id : model.f32Id;
      setStatus("running");
      setError(null);
      const engine = createEngine();
      try {
        const startedAt = performance.now();
        await engine.load(modelId);
        const loadMs = Math.round(performance.now() - startedAt);

        let stats: LLMStats | null = null;
        for await (const delta of engine.chat([{ role: "user", content: BENCHMARK_PROMPT }], {
          temperature: 0,
          maxTokens: BENCHMARK_MAX_TOKENS,
          onStats: (s) => {
            stats = s;
          },
        })) {
          void delta;
        }
        if (!stats) throw new Error("The speed check could not measure this device.");
        const measured: LLMStats = stats;

        const result: BenchmarkResult = {
          modelId,
          paramsB: model.paramsB,
          promptTokensPerSec: measured.promptTokensPerSec,
          generationTokensPerSec: measured.generationTokensPerSec,
          loadMs,
          measuredAt: Date.now(),
          engine: engine.kind,
        };
        await updatePrefs.mutateAsync({ aiBenchmark: result });
        setStatus("idle");
      } catch (e) {
        setError(errorMessage(e, "The speed check failed."));
        setStatus("error");
      } finally {
        await engine.unload().catch(() => undefined);
      }
    },
    [signals, updatePrefs],
  );

  return { signals, benchmark: stored.data ?? null, status, error, run };
}
