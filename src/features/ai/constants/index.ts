import type { LLMModelOption } from "../types";

/**
 * Models offered by the WebLLM engine (ids from the prebuilt WebLLM model list).
 * Sizes are approximate; Phase 4 replaces the static default with a device-based suggestion.
 */
export const LLM_MODELS: LLMModelOption[] = [
  {
    id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
    label: "Qwen2.5 0.5B (fastest)",
    downloadMB: 400,
    vramMB: 945,
    note: "Weaker answers, runs on most devices.",
  },
  {
    id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    label: "Qwen2.5 1.5B (balanced)",
    downloadMB: 1000,
    vramMB: 1630,
    note: "Good balance of speed and quality.",
  },
  {
    id: "Qwen2.5-3B-Instruct-q4f16_1-MLC",
    label: "Qwen2.5 3B (best quality)",
    downloadMB: 2000,
    vramMB: 2504,
    note: "Slower; needs a strong device.",
  },
];

export const DEFAULT_LLM_MODEL_ID = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";

/** Window key the E2E tests use to inject a fake engine (never set in production). */
export const TEST_ENGINE_KEY = "__PULSE_AI_TEST_ENGINE__";
