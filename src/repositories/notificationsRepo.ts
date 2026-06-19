import { typedDb } from "../db/dexie";
import { Notification as DbNotification } from "../db/types";
import { generateId } from "../lib/utils";

/**
 * Notifications Repository
 * Handles data access for the notifications table.
 */
export const notificationsRepo = {
  async getNotifications(userEmail?: string) {
    if (userEmail) {
      return await typedDb.notifications
        .where("userEmail")
        .equals(userEmail)
        .filter((n) => !n.deleted)
        .reverse()
        .toArray();
    }
    return await typedDb.notifications.filter((n) => !n.deleted).toArray();
  },

  async getUnreadCount(userEmail: string): Promise<number> {
    return await typedDb.notifications
      .where("userEmail")
      .equals(userEmail)
      .filter((n) => !n.deleted && !n.read)
      .count();
  },

  async createNotification(
    notification: Omit<DbNotification, "id" | "createdAt" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<string> {
    const now = Date.now();
    const windowStart = now - 24 * 60 * 60 * 1000;
    const normalizedTitle = (notification.title as string).toLowerCase().trim();

    // Dedup within a 24h window: prefer sourceId match, fall back to title+category.
    const existing = await typedDb.notifications
      .where("userEmail")
      .equals(notification.userEmail as string)
      .filter((n) =>
        n.createdAt > windowStart &&
        (notification.sourceId
          ? n.sourceId === notification.sourceId
          : n.normalizedTitle === normalizedTitle && n.category === notification.category),
      )
      .first();

    if (existing) return existing.id;

    const id = generateId();
    await typedDb.notifications.add({
      ...notification,
      id,
      normalizedTitle,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as DbNotification);
    return id;
  },

  async markAsRead(id: string): Promise<void> {
    await typedDb.notifications.update(id, { read: true });
  },

  async markAllAsRead(userEmail: string): Promise<void> {
    const unread = await typedDb.notifications
      .where("userEmail")
      .equals(userEmail)
      .filter((n) => !n.read)
      .toArray();

    await Promise.all(
      unread.map((n) => typedDb.notifications.update(n.id, { read: true }))
    );
  },

  async deleteNotification(id: string): Promise<void> {
    return await typedDb.notifications.delete(id);
  },
};
