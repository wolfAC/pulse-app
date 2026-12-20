import { LLM_MODELS, TEST_ENGINE_KEY } from "../constants";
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

/** Deletes every downloaded model from this device. */
export async function deleteAllModels(): Promise<void> {
  if (hasTestEngine()) return;
  if (preferredKind === "native") {
    const { deleteNativeModels } = await import("./native-engine");
    await deleteNativeModels();
    return;
  }
  const { deleteModelAllInfoInCache } = await import("@mlc-ai/web-llm");
  for (const model of LLM_MODELS) {
    for (const id of [model.id, model.f32Id]) {
      try {
        await deleteModelAllInfoInCache(id);
      } catch {
        // Not downloaded, or the cache is unavailable: nothing to free.
      }
    }
  }
}

/**
 * Frees the space used by every downloaded model except `keepModelId`, so only the model in
 * use stays on the device. Returns how many models were removed.
 */
export async function deleteOtherModels(keepModelId: string): Promise<number> {
  if (hasTestEngine()) return 0;
  const keep = LLM_MODELS.find((m) => m.id === keepModelId || m.f32Id === keepModelId);
  const others = LLM_MODELS.filter((m) => m !== keep);
  if (preferredKind === "native") {
    const { deleteNativeModels } = await import("./native-engine");
    await deleteNativeModels(keep?.gguf.fileName);
    return others.length;
  }
  const { deleteModelAllInfoInCache } = await import("@mlc-ai/web-llm");
  let removed = 0;
  for (const model of others) {
    for (const id of [model.id, model.f32Id]) {
      try {
        await deleteModelAllInfoInCache(id);
        removed++;
      } catch {
        // Not downloaded, or the cache is unavailable: nothing to free.
      }
    }
  }
  return removed;
}
