import { BrowserNotifications } from "@/lib/notifications/browser-notifications";
import { notificationsRepo } from "@/repositories/notificationsRepo";

export const updateSourceId = (version: string) => `app-update:${version}`;

/**
 * Tells the person once per version: a notification-center entry and an OS alert (native notification in
 * the Tauri app, Web Notification in the browser). Returns false when this version was announced before,
 * so the 6-hourly check never nags.
 */
export async function announceUpdate(userEmail: string, version: string): Promise<boolean> {
  const sourceId = updateSourceId(version);
  if (await notificationsRepo.hasSourceId(userEmail, sourceId)) return false;
  const { created } = await notificationsRepo.createNotificationIfNew({
    userEmail,
    title: "Update available",
    message: `Pulse ${version} is ready. Open to see what's new and update.`,
    type: "system",
    category: "general",
    priority: "high",
    sourceId,
    actionUrl: "/settings?update=1",
    read: false,
  });
  if (!created) return false;
  await BrowserNotifications.send("Pulse update available", {
    body: `Version ${version} is ready to install.`,
    icon: "/favicon.ico",
  });
  return true;
}
