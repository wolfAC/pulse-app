"use client";

export const BrowserNotifications = {
  async requestPermission(): Promise<NotificationPermission> {
    if (!("Notification" in window)) {
      return "denied";
    }
    return await Notification.requestPermission();
  },

  async send(title: string, options: NotificationOptions = {}) {
    if (!("Notification" in window)) {
      console.warn("Browser notifications not supported");
      return;
    }

    if (Notification.permission === "granted") {
      new Notification(title, options);
    } else if (Notification.permission !== "denied") {
      const permission = await this.requestPermission();
      if (permission === "granted") {
        new Notification(title, options);
      }
    }
  },

  getPermission(): NotificationPermission | "unsupported" {
    if (!("Notification" in window)) return "unsupported";
    return Notification.permission;
  }
};
