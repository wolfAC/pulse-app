import { RazorpayOptions, RazorpayInstance } from "@/features/premium/types";

export interface ElectronFetchResult {
  ok: boolean;
  status: number;
  statusText: string;
  body: string;
}

export interface DesktopAPI {
  notify(o: { title: string; body: string }): Promise<void>;
  fetch(url: string, options?: { method?: string; headers?: Record<string, string>; body?: string }): Promise<ElectronFetchResult>;
  getVersion(): Promise<string>;
  openFile(): Promise<string[] | null>;
  openFolder(): Promise<string[] | null>;
  saveFile(o: { defaultName: string }): Promise<string | null>;
  secureStore: {
    set(key: string, value: string): Promise<{ success: boolean }>;
    get(key: string): Promise<string | null>;
    delete(key: string): Promise<{ success: boolean }>;
  };
  checkForUpdates(): Promise<{ status: string; result?: unknown }>;
  setIcon(dataUrlPng: string): Promise<{ success: boolean; error?: string }>;
  openExternal(url: string): Promise<void>;
  openAuthPopup(url: string, title?: string): Promise<void>;
  onDeepLink(cb: (url: string) => void): void;
  startOAuthServer(): Promise<number>;
  onOAuthCallback(cb: (relativeUrl: string) => void): void;
  stopOAuthServer(): Promise<void>;
  /** Tauri only: downloads the update found by `checkForUpdates`, installs it and restarts. */
  installUpdate?(): Promise<void>;
  /** Tauri only: writes a file at a path the user picked via `saveFile`. */
  writeTextFile?(path: string, contents: string): Promise<void>;
  /** Tauri only: Google token request signed with the desktop client secret held natively. */
  googleTokenRequest?(formBody: string): Promise<ElectronFetchResult>;
}

declare global {
  interface Window {
    Razorpay: {
      new (options: RazorpayOptions): RazorpayInstance;
    };
    desktop?: DesktopAPI;
  }
}