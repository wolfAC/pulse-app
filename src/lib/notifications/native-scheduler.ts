import { reminderFireTimes, reminderMessage } from "@/features/events/lib/reminders";
import type { Event } from "@/features/events/types";
import { isTauriRuntime } from "@/lib/desktop/tauri-bridge";

/**
 * Hands event reminders to the operating system so they fire with the app closed.
 * - Desktop: the Rust scheduler (src-tauri/src/reminders.rs) owns the timer; the app lives in the tray.
 * - Android: the notification plugin schedules OS alarms.
 * - Web / iOS: nothing; the in-app check (reminder worker) covers an open app.
 */

export interface NativeReminder {
  id: string;
  atMs: number;
  title: string;
  body: string;
}

const ANDROID_ID_BASE = 1_000_000_000;

function isAndroid(): boolean {
  return typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
}

/** Every upcoming reminder of every event, in the text the notification will show. */
export function buildNativeReminders(events: Event[], now: number = Date.now()): NativeReminder[] {
  return events.flatMap((ev) =>
    reminderFireTimes(ev, now).map((fire) => ({
      id: `event:${ev.id}:${fire.offsetMin}`,
      atMs: fire.at,
      title: "Event reminder",
      body: reminderMessage(ev.title, fire),
    })),
  );
}

/** Stable positive int id inside a reserved range, so a re-sync can cancel exactly our own alarms. */
export function androidNotificationId(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return ANDROID_ID_BASE + (Math.abs(h) % 1_000_000_000);
}

export async function syncEventReminders(events: Event[]): Promise<void> {
  if (!isTauriRuntime()) return;
  const reminders = buildNativeReminders(events);

  if (isAndroid()) {
    const n = await import("@tauri-apps/plugin-notification");
    if (reminders.length > 0 && !(await n.isPermissionGranted())) {
      if ((await n.requestPermission()) !== "granted") return;
    }
    const stale = (await n.pending()).map((p) => p.id).filter((id) => id >= ANDROID_ID_BASE);
    if (stale.length > 0) await n.cancel(stale);
    for (const r of reminders) {
      n.sendNotification({
        id: androidNotificationId(r.id),
        title: r.title,
        body: r.body,
        schedule: n.Schedule.at(new Date(r.atMs), false, true),
        icon: "ic_notification",
        iconColor: "#5B6BFF",
      });
    }
    return;
  }

  // The OS notification is shown by Rust, but the permission (macOS, Windows) is asked from here.
  if (reminders.length > 0) {
    const n = await import("@tauri-apps/plugin-notification");
    if (!(await n.isPermissionGranted())) await n.requestPermission();
  }
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("reminders_sync", { items: reminders });
}
