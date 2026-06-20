import { BrowserNotifications } from "./browser-notifications";
import { goalsRepo } from "@/repositories/goalsRepo";
import { eventsRepo } from "@/repositories/eventsRepo";
import { notificationsRepo } from "@/repositories/notificationsRepo";
import { Notification } from "@/db/types";

interface NotificationInput {
  userEmail: string;
  title: string;
  message: string;
  type: Notification["type"];
  category: Notification["category"];
  read: boolean;
  priority: Notification["priority"];
  sourceId?: string;
  actionUrl?: string;
  scheduledFor?: string;
  [key: string]: unknown;
}

type WorkerMessage =
  | { type: "REMINDERS_READY"; payload: { notifications: NotificationInput[] } }
  | { type: "CHECK_ERROR"; payload: { error: string } };

class ReminderWorkerManager {
  private worker: Worker | null = null;

  init() {
    if (this.worker) return;

    this.worker = new Worker(new URL("./reminder.worker.ts", import.meta.url), {
      type: "module",
    });

    this.worker.onmessage = async (e: MessageEvent<WorkerMessage>) => {
      const { type, payload } = e.data;

      if (type === "REMINDERS_READY") {
        for (const n of payload.notifications) {
          await notificationsRepo.createNotification(n);
          BrowserNotifications.send(n.title, { body: n.message, icon: "/favicon.ico" });
        }
      } else if (type === "CHECK_ERROR") {
        console.error("[ReminderManager] Reminders check failed:", payload.error);
      }
    };
  }

  async checkReminders(userEmail: string) {
    if (!this.worker) {
      console.error("[ReminderManager] Worker not initialized. Call init() first.");
      return;
    }

    const [goals, events] = await Promise.all([
      goalsRepo.getGoals(userEmail),
      eventsRepo.getEvents(userEmail),
    ]);

    const items = [
      ...goals.map((g) => ({ id: g.id, title: g.title, dueDate: g.dueDate, status: g.status, kind: "goal" as const })),
      ...events.map((ev) => ({ id: ev.id, title: ev.title, startDate: ev.startDate, kind: "event" as const })),
    ];

    this.worker.postMessage({ type: "CHECK_REMINDERS", payload: { userEmail, items } });
  }

  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}

export const reminderWorkerManager = new ReminderWorkerManager();
