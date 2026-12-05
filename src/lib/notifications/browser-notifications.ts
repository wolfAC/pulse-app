"use client";

export const BrowserNotifications = {
  async requestPermission(): Promise<NotificationPermission> {
    if (!("Notification" in window)) {
      return "denied";
    }
    return await Notification.requestPermission();
  },

  async send(title: string, options: NotificationOptions = {}) {
    // Desktop shell: native OS notification. The WebView's Web Notification API
    // is unreliable (notably WKWebView).
    if (typeof window !== "undefined" && window.desktop?.notify) {
      await window.desktop.notify({ title, body: options.body ?? "" });
      return;
    }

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
