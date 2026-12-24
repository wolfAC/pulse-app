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
let pendingApkUrl: string | undefined;

const RELEASES_API = "https://api.github.com/repos/wolfAC/pulse-app/releases/latest";

function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

/** iPhone, iPod and iPad. iPadOS reports a Mac user agent, so it is told apart by its touch screen. */
export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  );
}

/** True when `latest` is a higher dotted version than `current` ("0.2.0" > "0.1.9"). */
export function isNewerVersion(latest: string, current: string): boolean {
  const parse = (v: string) => v.replace(/^v/i, "").split(/[.+-]/).map((n) => parseInt(n, 10) || 0);
  const a = parse(latest);
  const b = parse(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return false;
}

// Tauri's updater plugin does not run on Android, so read the latest published
// GitHub release and hand the APK to the system downloader/installer.
async function checkAndroidUpdate(): ReturnType<DesktopAPI["checkForUpdates"]> {
  const { fetch: tauriFetch } = await import("@tauri-apps/plugin-http");
  const res = await tauriFetch(RELEASES_API, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) return { status: "unsupported" }; // 404: nothing published yet
  const release = (await res.json()) as {
    tag_name?: string;
    body?: string;
    assets?: { name: string; browser_download_url: string }[];
  };
  const { getVersion } = await import("@tauri-apps/api/app");
  const latest = release.tag_name ?? "";
  if (!latest || !isNewerVersion(latest, await getVersion())) return { status: "up-to-date" };
  const apk = release.assets?.find((a) => a.name.endsWith(".apk"));
  if (!apk) return { status: "unsupported" };
  pendingApkUrl = apk.browser_download_url;
  return {
    status: "available",
    result: { version: latest.replace(/^v/i, ""), notes: release.body, manual: true },
  };
}

function buildBridge(): DesktopAPI {
  return {
    async notify({ title, body }) {
      const n = await import("@tauri-apps/plugin-notification");
      let granted = await n.isPermissionGranted();
      if (!granted) granted = (await n.requestPermission()) === "granted";
      // Android needs a monochrome drawable (res/drawable/ic_notification.xml)
      // for the status bar; elsewhere the platform default is used.
      const android = isAndroid();
      if (granted) {
        n.sendNotification({
          title,
          body,
          ...(android ? { icon: "ic_notification", iconColor: "#5B6BFF" } : {}),
        });
      }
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
        if (isAndroid()) return await checkAndroidUpdate();
        const { check } = await import("@tauri-apps/plugin-updater");
        const update = await check();
        if (!update) return { status: "up-to-date" };
        pendingUpdate = update;
        return { status: "available", result: { version: update.version, notes: update.body } };
      } catch (error) {
        // Dev and debug builds have no updater config, so the plugin is not loaded: nothing to check.
        const text = error instanceof Error ? error.message : String(error);
        if (/plugin|not allowed|command .* not found/i.test(text) && !/network|connect|dns|timed? ?out|platform/i.test(text)) {
          return { status: "unsupported" };
        }
        // Offline, a bad response or a release without this platform: a real failure the person should see.
        throw error instanceof Error ? error : new Error(text);
      }
    },

    async installUpdate(onProgress) {
      if (isAndroid()) {
        if (!pendingApkUrl) throw new Error("No update to install. Check for updates first.");
        const { openUrl } = await import("@tauri-apps/plugin-opener");
        await openUrl(pendingApkUrl); // browser downloads; the user taps to install
        return;
      }
      if (!pendingUpdate) throw new Error("No update to install. Check for updates first.");
      let downloaded = 0;
      let total: number | undefined;
      await pendingUpdate.downloadAndInstall((event) => {
        if (event.event === "Started") {
          total = event.data.contentLength;
          onProgress?.({ phase: "downloading", downloaded, total });
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          onProgress?.({ phase: "downloading", downloaded, total });
        } else {
          onProgress?.({ phase: "installing", downloaded, total });
        }
      });
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    },

    onUpdateAvailable(cb) {
      let unlisten: (() => void) | undefined;
      let stopped = false;
      void import("@tauri-apps/api/event").then(async ({ listen }) => {
        const off = await listen<{ version: string; notes?: string }>("app-update-available", (e) => cb(e.payload));
        if (stopped) off();
        else unlisten = off;
      });
      return () => {
        stopped = true;
        unlisten?.();
      };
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

    async getBackgroundState() {
      const { invoke } = await import("@tauri-apps/api/core");
      return invoke<import("@/types/global").BackgroundState>("background_state");
    },

    async setTrayEnabled(enabled) {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("set_tray_enabled", { enabled });
    },

    async setAutostart(enabled) {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("set_autostart", { enabled });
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
