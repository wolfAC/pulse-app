import type { AIDomain, LLMModelOption } from "../types";

/**
 * Models offered by the WebLLM engine (ids from the prebuilt WebLLM model list).
 * Sizes are approximate; Phase 4 replaces the static default with a device-based suggestion.
 */
export const LLM_MODELS: LLMModelOption[] = [
  {
    id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
    f32Id: "Qwen2.5-0.5B-Instruct-q4f32_1-MLC",
    label: "Qwen2.5 0.5B (fastest)",
    paramsB: 0.5,
    speedFactor: 1,
    downloadMB: 400,
    vramMB: 945,
    vramF32MB: 1060,
    note: "Weaker answers, runs on most devices.",
    gguf: {
      url: "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf",
      fileName: "qwen2.5-0.5b-instruct-q4_k_m.gguf",
      sha256: "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db",
      sizeBytes: 491400032,
    },
  },
  {
    id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    f32Id: "Qwen2.5-1.5B-Instruct-q4f32_1-MLC",
    label: "Qwen2.5 1.5B (balanced)",
    paramsB: 1.5,
    speedFactor: 1,
    downloadMB: 1000,
    vramMB: 1630,
    vramF32MB: 1889,
    note: "Good balance of speed and quality.",
    gguf: {
      url: "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf",
      fileName: "qwen2.5-1.5b-instruct-q4_k_m.gguf",
      sha256: "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e",
      sizeBytes: 1117320736,
    },
  },
  {
    id: "Qwen2.5-3B-Instruct-q4f16_1-MLC",
    f32Id: "Qwen2.5-3B-Instruct-q4f32_1-MLC",
    label: "Qwen2.5 3B (best quality)",
    paramsB: 3,
    speedFactor: 1,
    downloadMB: 2000,
    vramMB: 2505,
    vramF32MB: 2894,
    note: "Slower; needs a strong device.",
    gguf: {
      url: "https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf",
      fileName: "qwen2.5-3b-instruct-q4_k_m.gguf",
      sha256: "626b4a6678b86442240e33df819e00132d3ba7dddfe1cdc4fbb18e0a9615c62d",
      sizeBytes: 2104932768,
    },
  },
];

export const DEFAULT_LLM_MODEL_ID = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";

/** Window key the E2E tests use to inject a fake engine (never set in production). */
export const TEST_ENGINE_KEY = "__PULSE_AI_TEST_ENGINE__";

/**
 * Recommendation thresholds. PROVISIONAL: they are starting points and must be tuned from
 * benchmark runs on real devices (see the plan, Phase 4 owner step).
 */
export const RECOMMEND = {
  /** Generation speed (tokens/s) at or above which a model is "recommended". */
  goodTokensPerSec: 10,
  /** Below this a model is "not recommended". */
  slowTokensPerSec: 5,
  /** Share of the memory estimate a model may use. */
  memoryBudgetFraction: 0.45,
  /** Weights are not the only thing in memory (KV cache, runtime). */
  runtimeOverhead: 1.15,
  /** Free storage needed as a multiple of the download size. */
  storageHeadroom: 1.25,
  /** Memory assumed (MB) when the browser does not say. */
  unknownMemoryBudgetMB: { mobile: 2048, desktop: 4096 },
  /** `deviceMemory` is capped at 8, so 8 means "8 or more". */
  cappedMemoryBudgetMB: { mobile: 3686, desktop: 5120 },
  /** Largest model suggested before any benchmark exists (billions of parameters). */
  untestedMaxParamsB: 1.5,
  untestedMaxParamsBLowMemoryMobile: 0.5,
  /** Typical prompt and answer sizes for the time estimate (see ai-context token budget). */
  estimatePromptTokens: 700,
  estimateAnswerTokens: 120,
} as const;

/** Prompt used by the quick speed check (about 250 tokens, asks for a short answer). */
export const BENCHMARK_PROMPT =
  "Facts: Expenses 62000, Income 85000, Savings rate 27 percent, Top category Food 18000, Over budget Dining. ".repeat(
    8,
  ) + "In one short sentence, what is the top spending category?";
export const BENCHMARK_MAX_TOKENS = 48;

export interface DomainConfig {
  label: string;
  /** False until the domain is wired end to end; the tab then shows "coming next". */
  enabled: boolean;
  description: string;
  /** Starter questions; the first ones are answered straight from the data. */
  prompts: string[];
}

export const DOMAIN_CONFIG: Record<AIDomain, DomainConfig> = {
  finance: {
    label: "Finance",
    enabled: true,
    description: "Spending, budgets and savings",
    prompts: [
      "How much did I spend this month?",
      "Which budgets am I over?",
      "What is my savings rate?",
      "Why is my spending changing?",
    ],
  },
  health: {
    label: "Health",
    enabled: true,
    description: "Sleep, steps, workouts and water",
    prompts: [
      "What is my average sleep?",
      "How many workouts did I do this week?",
      "How is my sleep trending?",
      "Does my sleep move with my spending?",
    ],
  },
  performance: {
    label: "Performance",
    enabled: true,
    description: "Review scores and trends",
    prompts: [
      "What is my latest score?",
      "What is my weakest metric?",
      "What were my blockers?",
      "Why did my score change?",
    ],
  },
};

export const DEFAULT_DOMAIN: AIDomain = "finance";

export function parseDomain(value: string | null | undefined): AIDomain {
  return value === "finance" || value === "health" || value === "performance" ? value : DEFAULT_DOMAIN;
}
