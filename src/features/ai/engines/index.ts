import { TEST_ENGINE_KEY } from "../constants";
import type { LLMEngine } from "../types";
import { WebLLMEngine } from "./webllm-engine";

function testEngineFactory(): (() => LLMEngine) | null {
  if (typeof window === "undefined") return null;
  const factory = (window as unknown as Record<string, unknown>)[TEST_ENGINE_KEY];
  return typeof factory === "function" ? (factory as () => LLMEngine) : null;
}

/** True when E2E tests injected a fake engine, so real hardware checks are skipped. */
export function hasTestEngine(): boolean {
  return testEngineFactory() !== null;
}

/** Creates the engine for this runtime. E2E tests may inject a fake through `window[TEST_ENGINE_KEY]`. */
export function createEngine(): LLMEngine {
  const factory = testEngineFactory();
  return factory ? factory() : new WebLLMEngine();
}
