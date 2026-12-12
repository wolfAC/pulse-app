import type { EngineSupport } from "../types";

interface GpuLike {
  requestAdapter: () => Promise<unknown | null>;
}

export type Platform = "web" | "desktop" | "android" | "ios";

/** Where the app is running: the browser, or inside the Tauri shell on desktop or a phone. */
export function detectPlatform(): Platform {
  if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return "web";
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  return "desktop";
}

/** Why the assistant cannot run here, in words that fit the platform. */
export function noWebGpuReason(platform: Platform): string {
  switch (platform) {
    case "android":
      return "This phone's built-in web view does not support WebGPU, which the on-device assistant needs. A native engine for Android is planned.";
    case "ios":
      return "This version of iOS does not expose WebGPU to the app, which the on-device assistant needs. A native engine for iOS is planned.";
    case "desktop":
      return "This system's built-in web view does not support WebGPU, which the on-device assistant needs. Update your OS or use Pulse in a recent Chrome or Edge. A native engine is planned.";
    default:
      return "This device or browser does not support WebGPU, which the on-device assistant needs.";
  }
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
    return { supported: false, reason: noWebGpuReason(detectPlatform()) };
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
