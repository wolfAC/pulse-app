import { nativeDeviceInfo } from "../engines/native-engine";
import type { DeviceSignals, GpuSignals } from "../types";
import { detectPlatform } from "./engine-support";

interface GpuAdapterLike {
  features?: { has: (name: string) => boolean };
  limits?: { maxBufferSize?: number; maxStorageBufferBindingSize?: number };
  info?: { vendor?: string; architecture?: string };
  requestAdapterInfo?: () => Promise<{ vendor?: string; architecture?: string }>;
}

interface NavigatorExtras {
  gpu?: { requestAdapter: () => Promise<GpuAdapterLike | null> };
  deviceMemory?: number;
  connection?: { effectiveType?: string; saveData?: boolean };
  getBattery?: () => Promise<{ level: number; charging: boolean }>;
  userAgentData?: { mobile?: boolean };
}

const NO_GPU: GpuSignals = {
  available: false,
  shaderF16: false,
  maxBufferBytes: null,
  maxStorageBindingBytes: null,
  vendor: null,
  architecture: null,
};

async function readGpu(nav: NavigatorExtras): Promise<GpuSignals> {
  if (!nav.gpu) return NO_GPU;
  try {
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) return NO_GPU;
    let info = adapter.info;
    if (!info && adapter.requestAdapterInfo) info = await adapter.requestAdapterInfo().catch(() => undefined);
    return {
      available: true,
      shaderF16: adapter.features?.has("shader-f16") ?? false,
      maxBufferBytes: adapter.limits?.maxBufferSize ?? null,
      maxStorageBindingBytes: adapter.limits?.maxStorageBufferBindingSize ?? null,
      vendor: info?.vendor || null,
      architecture: info?.architecture || null,
    };
  } catch {
    return NO_GPU;
  }
}

export interface CollectOptions {
  /** Treat the GPU as available (used when a test engine stands in for the real runtime). */
  assumeGpu?: boolean;
}

/**
 * Collects what this browser or WebView will tell us about the device. Everything stays on the
 * device; nothing is sent anywhere. Many fields are Chromium-only, so unknown values are null.
 */
export async function collectDeviceSignals(options: CollectOptions = {}): Promise<DeviceSignals> {
  const nav = (typeof navigator === "undefined" ? {} : navigator) as Navigator & NavigatorExtras;
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;

  // Inside the Tauri app the native engine runs the model (Metal or CPU), so WebGPU is not needed.
  const native = detectPlatform() !== "web" ? await nativeDeviceInfo() : null;

  const [gpu, storage, battery] = await Promise.all([
    native ? Promise.resolve<GpuSignals>({ ...NO_GPU, available: true, shaderF16: true, vendor: native.backend }) : readGpu(nav),
    nav.storage?.estimate?.().catch(() => null) ?? Promise.resolve(null),
    nav.getBattery?.().catch(() => null) ?? Promise.resolve(null),
  ]);

  const isMobile = nav.userAgentData?.mobile ?? /Android|iPhone|iPad|iPod/i.test(ua);
  const freeBytes = storage?.quota != null && storage.usage != null ? storage.quota - storage.usage : null;

  return {
    isMobile,
    deviceMemoryGB: nav.deviceMemory ?? null,
    cpuCores: native?.cpuCores ?? nav.hardwareConcurrency ?? null,
    gpu: options.assumeGpu && !gpu.available ? { ...NO_GPU, available: true, shaderF16: true } : gpu,
    storageFreeMB: freeBytes != null ? Math.floor(freeBytes / (1024 * 1024)) : null,
    effectiveType: nav.connection?.effectiveType ?? null,
    saveData: nav.connection?.saveData ?? false,
    batteryLevel: battery?.level ?? null,
    charging: battery?.charging ?? null,
  };
}
