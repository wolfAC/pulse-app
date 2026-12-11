import { RECOMMEND } from "../constants";
import type {
  BenchmarkResult,
  DeviceSignals,
  FitLabel,
  LLMModelOption,
  ModelRecommendation,
  TimeEstimate,
} from "../types";

export interface RecommendOptions {
  /** Ids (f16 or f32 build) that failed to load on this device before. */
  failedModelIds?: string[];
  promptTokens?: number;
  answerTokens?: number;
}

/** Memory (MB) the model may use on this device. Conservative when the browser does not say. */
export function memoryBudgetMB(signals: DeviceSignals): number {
  const kind = signals.isMobile ? "mobile" : "desktop";
  const gb = signals.deviceMemoryGB;
  if (gb == null) return RECOMMEND.unknownMemoryBudgetMB[kind];
  if (gb >= 8) return RECOMMEND.cappedMemoryBudgetMB[kind];
  return gb * 1024 * RECOMMEND.memoryBudgetFraction;
}

export function projectSpeed(bench: BenchmarkResult, model: LLMModelOption) {
  const scale = (bench.paramsB / model.paramsB) * model.speedFactor;
  return { prompt: bench.promptTokensPerSec * scale, generation: bench.generationTokensPerSec * scale };
}

export function estimateTime(
  speed: { prompt: number; generation: number },
  measured: boolean,
  promptTokens: number,
  answerTokens: number,
): TimeEstimate {
  const first = promptTokens / speed.prompt;
  const total = first + answerTokens / speed.generation;
  const [lo, hi] = measured ? [0.85, 1.2] : [0.7, 1.5];
  return { firstWordSec: [first * lo, first * hi], totalSec: [total * lo, total * hi], measured };
}

const SLOW_NETWORKS = new Set(["slow-2g", "2g", "3g"]);

/**
 * Ranks the models for this device. Pure: all inputs are passed in, so it is easy to test with
 * fixture devices. Without a benchmark it only checks that a model fits; with one it also
 * projects speed and a time per answer.
 */
export function recommendModels(
  signals: DeviceSignals,
  benchmark: BenchmarkResult | null,
  models: LLMModelOption[],
  options: RecommendOptions = {},
): ModelRecommendation[] {
  const promptTokens = options.promptTokens ?? RECOMMEND.estimatePromptTokens;
  const answerTokens = options.answerTokens ?? RECOMMEND.estimateAnswerTokens;
  const failed = new Set(options.failedModelIds ?? []);
  const budget = memoryBudgetMB(signals);
  const hasBenchmark =
    !!benchmark && benchmark.promptTokensPerSec > 0 && benchmark.generationTokensPerSec > 0;

  // A model that failed to load rules out that model and anything larger.
  const smallestFailedParams = models
    .filter((m) => failed.has(m.id) || failed.has(m.f32Id))
    .reduce((min, m) => Math.min(min, m.paramsB), Infinity);

  const recs: ModelRecommendation[] = models.map((model) => {
    const useF16 = signals.gpu.shaderF16;
    const modelId = useF16 ? model.id : model.f32Id;
    const vramMB = useF16 ? model.vramMB : model.vramF32MB;
    const blockers: string[] = [];

    if (!signals.gpu.available) {
      blockers.push("This device or browser does not support WebGPU.");
    } else if (model.paramsB >= smallestFailedParams) {
      blockers.push("A model this size failed to load on this device before.");
    } else {
      const needed = vramMB * RECOMMEND.runtimeOverhead;
      if (needed > budget) {
        blockers.push(`Needs about ${Math.round(needed)} MB of memory; about ${Math.round(budget)} MB is available.`);
      }
      const neededStorage = model.downloadMB * RECOMMEND.storageHeadroom;
      if (signals.storageFreeMB != null && signals.storageFreeMB < neededStorage) {
        blockers.push(
          `Needs about ${Math.round(neededStorage)} MB of free storage; ${signals.storageFreeMB} MB is free.`,
        );
      }
    }

    if (blockers.length > 0) {
      return { model, modelId, label: "unavailable" as FitLabel, reasons: blockers, estimate: null };
    }

    const reasons: string[] = [];
    let label: FitLabel = "untested";
    let estimate: TimeEstimate | null = null;

    if (hasBenchmark && benchmark) {
      const speed = projectSpeed(benchmark, model);
      estimate = estimateTime(speed, benchmark.paramsB === model.paramsB, promptTokens, answerTokens);
      label =
        speed.generation >= RECOMMEND.goodTokensPerSec
          ? "recommended"
          : speed.generation >= RECOMMEND.slowTokensPerSec
            ? "works_slow"
            : "not_recommended";
      reasons.push(`About ${speed.generation.toFixed(1)} tokens per second on this device.`);
    }

    const slowNet = signals.saveData || (signals.effectiveType && SLOW_NETWORKS.has(signals.effectiveType));
    if (slowNet || signals.isMobile) {
      reasons.push(`Download is about ${model.downloadMB} MB; use Wi-Fi.`);
    }
    if (signals.batteryLevel != null && signals.batteryLevel < 0.2 && signals.charging === false) {
      reasons.push("Battery is low; the model will drain it quickly.");
    }

    return { model, modelId, label, reasons, estimate };
  });

  // Before any benchmark, mark one sensible default as recommended.
  if (!hasBenchmark) {
    const cap =
      signals.isMobile && (signals.deviceMemoryGB ?? 0) < 6
        ? RECOMMEND.untestedMaxParamsBLowMemoryMobile
        : RECOMMEND.untestedMaxParamsB;
    const pick = recs
      .filter((r) => r.label === "untested" && r.model.paramsB <= cap)
      .sort((a, b) => b.model.paramsB - a.model.paramsB)[0];
    if (pick) pick.label = "recommended";
  }

  return recs;
}

/** The model to preselect: the largest "recommended" one, else the fastest that still works. */
export function pickRecommended(recs: ModelRecommendation[]): ModelRecommendation | null {
  const best = (label: FitLabel) =>
    recs.filter((r) => r.label === label).sort((a, b) => b.model.paramsB - a.model.paramsB)[0];
  return best("recommended") ?? recs.filter((r) => r.label === "works_slow").sort((a, b) => a.model.paramsB - b.model.paramsB)[0] ?? null;
}

/** "about 8-12 s" style text for an estimate range. */
export function formatSeconds([low, high]: [number, number]): string {
  const lo = Math.max(1, Math.round(low));
  const hi = Math.max(lo, Math.round(high));
  return lo === hi ? `about ${lo} s` : `about ${lo}-${hi} s`;
}
