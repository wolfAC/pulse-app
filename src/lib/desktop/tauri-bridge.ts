import type { DesktopAPI, ElectronFetchResult } from "@/types/global";

/**
 * Implements the `window.desktop` contract (`DesktopAPI`) on top of Tauri 2 so
 * the code written for the Electron shell (useDesktop, login, Drive) keeps
 * working unchanged. Tauri modules are imported lazily so the web build never
 * loads them.
 *
 * Not wired: secure store. It rejects explicitly instead of failing silently.
 */

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function isMobileWebView(): boolean {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

const notReady = (what: string, phase: string) =>
  Promise.reject(new Error(`${what} is not available in the Tauri build yet (${phase}).`));

let oauthUnlisten: Promise<() => void> | undefined;
let pendingUpdate: import("@tauri-apps/plugin-updater").Update | undefined;

function buildBridge(): DesktopAPI {
  return {
    async notify({ title, body }) {
      const n = await import("@tauri-apps/plugin-notification");
      let granted = await n.isPermissionGranted();
      if (!granted) granted = (await n.requestPermission()) === "granted";
      if (granted) n.sendNotification({ title, body });
    },

    async fetch(url, options): Promise<ElectronFetchResult> {
      const { fetch: tauriFetch } = await import("@tauri-apps/plugin-http");
      const res = await tauriFetch(url, {
        method: options?.method,
        headers: options?.headers,
        body: options?.body,
      });
      return {
        ok: res.ok,
        status: res.status,
        statusText: res.statusText,
        body: await res.text(),
      };
    },

    async getVersion() {
      const { getVersion } = await import("@tauri-apps/api/app");
      return getVersion();
    },

    async openFile() {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const picked = await open({ multiple: true, directory: false });
      if (!picked) return null;
      return Array.isArray(picked) ? picked : [picked];
    },

    async openFolder() {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const picked = await open({ multiple: true, directory: true });
      if (!picked) return null;
      return Array.isArray(picked) ? picked : [picked];
    },

    async saveFile({ defaultName }) {
      const { save } = await import("@tauri-apps/plugin-dialog");
      return (await save({ defaultPath: defaultName })) ?? null;
    },

    secureStore: {
      set: () => notReady("secureStore", "not planned"),
      get: () => notReady("secureStore", "not planned"),
      delete: () => notReady("secureStore", "not planned"),
    },

    async checkForUpdates() {
      try {
        const { check } = await import("@tauri-apps/plugin-updater");
        const update = await check();
        if (!update) return { status: "up-to-date" };
        pendingUpdate = update;
        return { status: "available", result: { version: update.version, notes: update.body } };
      } catch {
        // Plugin not loaded (dev/debug build without updater config) or offline.
        return { status: "unsupported" };
      }
    },

    async installUpdate() {
      if (!pendingUpdate) throw new Error("No update to install. Check for updates first.");
      await pendingUpdate.downloadAndInstall();
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    },

    async setIcon() {
      return { success: false, error: "Changing the app icon is not supported." };
    },

    async openExternal(url) {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
    },

    // System browser replaces the embedded Electron popup (Google rejects
    // embedded webviews); the loopback server in src-tauri/src/oauth.rs receives the redirect.
    async openAuthPopup(url) {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
    },

    onDeepLink(cb) {
      void import("@tauri-apps/plugin-deep-link").then(async ({ getCurrent, onOpenUrl }) => {
        // URL that launched the app (cold start), then any later ones.
        (await getCurrent())?.forEach(cb);
        await onOpenUrl((urls) => urls.forEach(cb));
      });
    },

    // The native save dialog is desktop-only; on mobile callers fall back to
    // the in-page download.
    ...(isMobileWebView()
      ? {}
      : {
          async writeTextFile(path: string, contents: string) {
            const { writeTextFile } = await import("@tauri-apps/plugin-fs");
            await writeTextFile(path, contents);
          },
        }),

    async startOAuthServer() {
      const { invoke } = await import("@tauri-apps/api/core");
      return invoke<number>("start_oauth_server");
    },

    onOAuthCallback(cb) {
      // One active listener: a new sign-in replaces the previous one.
      oauthUnlisten?.then((off) => off());
      oauthUnlisten = import("@tauri-apps/api/event").then(({ listen }) =>
        listen<string>("oauth-callback", (event) => cb(event.payload)),
      );
    },

    async stopOAuthServer() {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("stop_oauth_server");
      const off = await oauthUnlisten;
      oauthUnlisten = undefined;
      off?.();
    },

    async googleTokenRequest(formBody) {
      const { invoke } = await import("@tauri-apps/api/core");
      return invoke<ElectronFetchResult>("google_token_request", { body: formBody });
    },
  };
}

/** Installs `window.desktop` when running inside Tauri. Safe to call repeatedly. */
export function installTauriBridge(): void {
  if (!isTauriRuntime() || window.desktop) return;
  window.desktop = buildBridge();
}
