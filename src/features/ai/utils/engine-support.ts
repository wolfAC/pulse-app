import type { EngineSupport } from "../types";

interface GpuLike {
  requestAdapter: () => Promise<unknown | null>;
}

/** Checks whether this runtime can run the WebLLM engine (needs WebGPU and a Worker). */
export async function detectEngineSupport(): Promise<EngineSupport> {
  if (typeof window === "undefined") {
    return { supported: false, reason: "The assistant runs in the browser only." };
  }
  if (typeof Worker === "undefined") {
    return { supported: false, reason: "This browser does not support web workers." };
  }
  const gpu = (navigator as Navigator & { gpu?: GpuLike }).gpu;
  if (!gpu) {
    return {
      supported: false,
      reason: "This device or browser does not support WebGPU, which the on-device assistant needs.",
    };
  }
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) {
      return { supported: false, reason: "No compatible GPU was found for the on-device assistant." };
    }
  } catch {
    return { supported: false, reason: "The GPU could not be initialised for the on-device assistant." };
  }
  return { supported: true, engine: "webllm" };
}
