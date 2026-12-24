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
/** E2E tests inject a fake speech engine here. */
export const STT_TEST_ENGINE_KEY = "__PULSE_STT_TEST_ENGINE__";

export interface SttFile {
  url: string;
  fileName: string;
  sha256: string;
  sizeBytes: number;
}

/** How big a voice model is, as the person picks it: small is quick, big is the most accurate. */
export type SttTier = "small" | "medium" | "big";

export interface SttModelOption {
  id: string;
  label: string;
  tier: SttTier;
  downloadMB: number;
  /** One line for Settings: what the person gets and what it costs. */
  note: string;
  /**
   * For the desktop and Android apps (Whisper through candle): the quantized weights, the model settings
   * and the vocabulary, each checked by SHA-256 after download. A model without them is browser only.
   */
  model?: SttFile;
  config?: SttFile;
  tokenizer?: SttFile;
  /** For browsers: the Hugging Face id of the model in ONNX form. A model without one is app only. */
  webModelId?: string;
}

/** What each runtime can run: the apps need the native files, a browser needs the ONNX id. */
export const sttModelsFor = (kind: "native" | "web" | undefined): SttModelOption[] =>
  kind === "web" ? STT_MODELS.filter((m) => m.webModelId) : kind === "native" ? STT_MODELS.filter((m) => m.model) : STT_MODELS;

const WHISPER_REPO = "https://huggingface.co/lmz/candle-whisper/resolve/main";

const DEMONTHOS = "https://huggingface.co/Demonthos";

/**
 * Speech models, English. The first is the default. The apps run tiny, distil-medium and large-v3-turbo
 * (small, medium, big); a browser runs tiny, base and small (small, medium, big).
 */
export const STT_MODELS: SttModelOption[] = [
  {
    id: "whisper-tiny-en-q8",
    webModelId: "onnx-community/whisper-tiny.en",
    label: "Whisper tiny (English)",
    tier: "small",
    downloadMB: 45,
    note: "Instant (under a second a phrase). Good for short commands; may mishear numbers, units and names.",
    model: {
      url: `${WHISPER_REPO}/model-tiny-en-q80.gguf`,
      fileName: "model-tiny-en-q80.gguf",
      sha256: "07997efe0b8d3577fc45d9b307ef578a01346f4088a5da4bd92377aaa3f72986",
      sizeBytes: 41841216,
    },
    config: {
      url: `${WHISPER_REPO}/config-tiny-en.json`,
      fileName: "config-tiny-en.json",
      sha256: "b5366317df280f79e6cc366f259f379674f81a8721d458acf2e00680ccb10b1d",
      sizeBytes: 1937,
    },
    tokenizer: {
      url: `${WHISPER_REPO}/tokenizer-tiny-en.json`,
      fileName: "tokenizer-tiny-en.json",
      sha256: "5eb60cec1e77aeeb6869a2bb5a8e01a84c3fe5d072d75369343021fe6f5310d0",
      sizeBytes: 2405679,
    },
  },
  {
    id: "whisper-base-en",
    webModelId: "onnx-community/whisper-base.en",
    label: "Whisper base (English)",
    tier: "medium",
    downloadMB: 80,
    note: "Hears numbers and names better than tiny. A second or two a phrase in the browser.",
  },
  {
    id: "whisper-small-en",
    webModelId: "onnx-community/whisper-small.en",
    label: "Whisper small (English)",
    tier: "big",
    downloadMB: 250,
    note: "The most accurate in a browser, with numbers, units and names. Several seconds a phrase and about 1 GB of memory.",
  },
  {
    id: "whisper-distil-medium-en",
    label: "Whisper distil-medium (English)",
    tier: "medium",
    downloadMB: 430,
    note: "Much more accurate, including numbers and units. Takes a few seconds a phrase and about 1 GB of memory; best on a recent computer.",
    model: {
      url: "https://huggingface.co/Demonthos/candle-quantized-whisper-medium-distil/resolve/main/model.gguf",
      fileName: "distil-medium-en-model.gguf",
      sha256: "71cee22268d12057ff07ac2b279ab5661b9c309995751b591c4ea55ed7986a13",
      sizeBytes: 430005504,
    },
    config: {
      url: "https://huggingface.co/Demonthos/candle-quantized-whisper-medium-distil/resolve/main/config.json",
      fileName: "distil-medium-en-config.json",
      sha256: "cb33648304b0ecc2d627a49e56759da8f2f73b9ab6b2071854ec81c1eeea705c",
      sizeBytes: 2264,
    },
    tokenizer: {
      url: "https://huggingface.co/Demonthos/candle-quantized-whisper-medium-distil/resolve/main/tokenizer.json",
      fileName: "distil-medium-en-tokenizer.json",
      sha256: "79eb6cded9fd5d31cc83def0bc5fc9b3afa4973df1da4c7fbc89c44adfa8fe32",
      sizeBytes: 2405678,
    },
  },
  {
    id: "whisper-large-v3-turbo",
    label: "Whisper large-v3-turbo",
    tier: "big",
    downloadMB: 476,
    note: "The most accurate: it even gets medicine and other names right. About 6 seconds a phrase on a laptop and heavy on memory; best on a recent computer. It is told to write English.",
    model: {
      url: `${DEMONTHOS}/candle-quantized-whisper-large-v3-turbo/resolve/main/model.gguf`,
      fileName: "large-v3-turbo-model.gguf",
      sha256: "3d8dcbabe5bf0a31c17731adaacedc2da4bdf8c85add73ba52dc4a2d608477ec",
      sizeBytes: 475640800,
    },
    config: {
      url: `${DEMONTHOS}/candle-quantized-whisper-large-v3-turbo/resolve/main/config.json`,
      fileName: "large-v3-turbo-config.json",
      sha256: "c5b526b3e3cd64cd8940dabb45e8ba726629e22d8ed389c29b552f9140daf04a",
      sizeBytes: 1256,
    },
    tokenizer: {
      url: `${DEMONTHOS}/candle-quantized-whisper-large-v3-turbo/resolve/main/tokenizer.json`,
      fileName: "large-v3-turbo-tokenizer.json",
      sha256: "297b13372ac43916285644fb9687add3cc62ee2a1adb60da3dc25cc94c1871fd",
      sizeBytes: 2710337,
    },
  },
];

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
      "What is my top spending category?",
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
      "How much water do I drink?",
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
      "What is my strongest metric?",
    ],
  },
};

export const DEFAULT_DOMAIN: AIDomain = "finance";

export function parseDomain(value: string | null | undefined): AIDomain {
  return value === "finance" || value === "health" || value === "performance" ? value : DEFAULT_DOMAIN;
}
