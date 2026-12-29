import { isTauriRuntime } from "@/lib/desktop/tauri-bridge";

/**
 * The system's own notification for an answer of the assistant.
 * - Android: MainActivity.kt shows it, and keeps the app awake while an answer is being written.
 * - Desktop and iOS: the notification plugin. - Web: the browser's.
 */
interface AnswerBridge {
  answerStarted?: () => void;
  answerEnded?: () => void;
  notifyAnswer?: (title: string, body: string, path: string) => void;
  takeOpenedPath?: () => string;
}

declare global {
  interface Window {
    __zensoOpen?: () => void;
  }
}

const bridge = () => (typeof window === "undefined" ? undefined : (window.PulseNative as AnswerBridge | undefined));

/** Asked when the first question is sent, the moment it makes sense. The system asks once, later calls do nothing. */
export async function askToNotify(): Promise<void> {
  if (isTauriRuntime()) {
    const n = await import("@tauri-apps/plugin-notification");
    if (!(await n.isPermissionGranted())) await n.requestPermission();
  } else if ("Notification" in window && Notification.permission === "default") {
    await Notification.requestPermission();
  }
}

export const answerStarted = (): void => bridge()?.answerStarted?.();
export const answerEnded = (): void => bridge()?.answerEnded?.();

export async function notifyAnswer(title: string, body: string, path: string, open: (path: string) => void): Promise<void> {
  const native = bridge();
  if (native?.notifyAnswer) return native.notifyAnswer(title, body, path);
  if (isTauriRuntime()) {
    const n = await import("@tauri-apps/plugin-notification");
    if (await n.isPermissionGranted()) n.sendNotification({ title, body });
    return;
  }
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const note = new Notification(title, { body, tag: path });
  note.onclick = () => {
    window.focus();
    note.close();
    open(path);
  };
}

/** Calls `open` with the chat of a tapped notification, also when the tap is what started the app. */
export function onNotificationOpened(open: (path: string) => void): () => void {
  const take = () => {
    const path = bridge()?.takeOpenedPath?.() ?? "";
    // Another app can start this one with any text, so only the assistant's own addresses count.
    if (/^\/assistant\?domain=[a-z]+(&chat=[\w-]+)?$/.test(path)) open(path);
  };
  window.__zensoOpen = take;
  take();
  return () => {
    window.__zensoOpen = undefined;
  };
}
