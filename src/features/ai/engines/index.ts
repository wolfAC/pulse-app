import { TEST_ENGINE_KEY } from "../constants";
import type { LLMEngine, LLMEngineKind } from "../types";
import { NativeEngine } from "./native-engine";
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

let preferredKind: LLMEngineKind = "webllm";

/** Set by the support check: use the native engine when the Tauri app can run it. */
export function setPreferredEngine(kind: LLMEngineKind): void {
  preferredKind = kind;
}

/**
 * Creates the engine for this runtime: native inside the Tauri app when it is available, WebLLM
 * otherwise. E2E tests may inject a fake through `window[TEST_ENGINE_KEY]`.
 */
export function createEngine(): LLMEngine {
  const factory = testEngineFactory();
  if (factory) return factory();
  return preferredKind === "native" ? new NativeEngine() : new WebLLMEngine();
}
