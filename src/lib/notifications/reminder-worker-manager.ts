import { BrowserNotifications } from "./browser-notifications";

type WorkerMessage =
  | { type: "CHECK_COMPLETE"; payload: { success: boolean } }
  | { type: "CHECK_ERROR"; payload: { error: string } }
  | { type: "TRIGGER_BROWSER_NOTIFICATION"; payload: { title: string; message: string } };

class ReminderWorkerManager {
  private worker: Worker | null = null;

  init() {
    if (this.worker) return;

    this.worker = new Worker(
      new URL("./reminder.worker.ts", import.meta.url),
      {
        type: "module",
      }
    );

    this.worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
      const { type, payload } = e.data;

      switch (type) {
        case "TRIGGER_BROWSER_NOTIFICATION":
          BrowserNotifications.send(payload.title, {
            body: payload.message,
            icon: "/favicon.ico",
          });
          break;
        case "CHECK_COMPLETE":
          console.log("[ReminderManager] Reminders check completed successfully.");
          break;
        case "CHECK_ERROR":
          console.error("[ReminderManager] Reminders check failed:", payload.error);
          break;
      }
    };
  }

  checkReminders(userEmail: string) {
    if (!this.worker) {
      console.error("[ReminderManager] Worker not initialized. Call init() first.");
      return;
    }

    this.worker.postMessage({
      type: "CHECK_REMINDERS",
      payload: { userEmail },
    });
  }

  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}

export const reminderWorkerManager = new ReminderWorkerManager();
