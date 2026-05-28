import { typedDb } from "../db/dexie";
import { Notification as DbNotification } from "../db/types";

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
        .reverse()
        .toArray();
    }
    return await typedDb.notifications.toArray();
  },

  async getUnreadCount(userEmail: string): Promise<number> {
    return await typedDb.notifications
      .where("userEmail")
      .equals(userEmail)
      .filter((n) => !n.read)
      .count();
  },

  async createNotification(
    notification: Omit<DbNotification, "id" | "createdAt">,
  ): Promise<string> {
    const id = crypto.randomUUID();
    await typedDb.notifications.add({
      ...notification,
      id,
      createdAt: new Date().toISOString(),
    });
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
