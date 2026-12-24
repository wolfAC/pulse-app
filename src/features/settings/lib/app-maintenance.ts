import { version } from "@/package.json";
import type { UpdateProgress } from "@/types/global";

/** Version of this build, from package.json. */
export const APP_VERSION: string = version;

export type UpdateCheckResult =
  // `manual`: the user finishes the install themselves (Android downloads an APK).
  | { status: "available"; version?: string; notes?: string; manual?: boolean; apply: (onProgress?: (p: UpdateProgress) => void) => Promise<void> }
  | { status: "up-to-date" }
  | { status: "unsupported" };

/** Native app version on desktop/Android, otherwise the web build's version. */
export async function getInstalledVersion(): Promise<string> {
  try {
    const native = await window.desktop?.getVersion?.();
    if (native) return native;
  } catch {
    // fall through to the web build version
  }
  return APP_VERSION;
}

function waitForActivation(worker: ServiceWorker, timeoutMs = 15000): Promise<void> {
  return new Promise((resolve) => {
    if (worker.state === "activated") return resolve();
    const timer = setTimeout(resolve, timeoutMs);
    worker.addEventListener("statechange", () => {
      if (worker.state === "activated") {
        clearTimeout(timer);
        resolve();
      }
    });
  });
}

/**
 * Looks for a newer version. Desktop/Android use the native updater; the web
 * app asks its service worker to re-check the server. Never touches user data.
 */
export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  const desktop = window.desktop;
  if (desktop?.checkForUpdates) {
    const res = await desktop.checkForUpdates();
    if (res.status === "available") {
      const info = res.result as { version?: string; notes?: string; manual?: boolean } | undefined;
      return {
        status: "available",
        version: info?.version,
        notes: info?.notes,
        manual: info?.manual === true,
        apply: async (onProgress) => {
          await desktop.installUpdate?.(onProgress);
        },
      };
    }
    return res.status === "up-to-date" ? { status: "up-to-date" } : { status: "unsupported" };
  }

  if (!("serviceWorker" in navigator)) return { status: "unsupported" };
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return { status: "unsupported" };

  let found = false;
  const onFound = () => {
    found = true;
  };
  reg.addEventListener("updatefound", onFound);
  try {
    await reg.update();
  } finally {
    reg.removeEventListener("updatefound", onFound);
  }

  const incoming = reg.installing ?? reg.waiting;
  if (!found && !incoming) return { status: "up-to-date" };
  if (incoming) await waitForActivation(incoming);
  return { status: "available", apply: async () => window.location.reload() };
}

/**
 * Clears downloaded app files (Cache Storage) and the service worker, which
 * the next load re-creates. Your data (IndexedDB, preferences, session) is NOT
 * touched. Returns how many caches were removed.
 */
export async function clearAppCache(): Promise<number> {
  let removed = 0;
  if ("caches" in window) {
    const keys = await caches.keys();
    const results = await Promise.all(keys.map((key) => caches.delete(key)));
    removed = results.filter(Boolean).length;
  }
  if ("serviceWorker" in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((reg) => reg.unregister()));
  }
  return removed;
}
