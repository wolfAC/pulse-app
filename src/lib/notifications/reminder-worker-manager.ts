import { BrowserNotifications } from "./browser-notifications";
import { goalsRepo } from "@/repositories/goalsRepo";
import { eventsRepo } from "@/repositories/eventsRepo";
import { habitsRepo } from "@/repositories/habitsRepo";
import { notificationsRepo } from "@/repositories/notificationsRepo";
import { notifyDuePayments } from "./due-payments";
import { typedDb } from "@/db/dexie";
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
          const { created } = await notificationsRepo.createNotificationIfNew(n);
          // Already recorded (the check runs every minute): the OS alert went out the first time.
          if (!created) continue;
          // In the Tauri app the native scheduler already shows the OS notification for an event
          // reminder at its exact time; here it is only recorded in the notification center.
          if (process.env.NEXT_PUBLIC_TARGET === "tauri" && n.sourceId?.startsWith("event:")) continue;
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

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [goals, events, habits, todayCheckIns] = await Promise.all([
      goalsRepo.getGoals(userEmail),
      eventsRepo.getEvents(userEmail),
      habitsRepo.getAll(userEmail),
      typedDb.habitCheckIns.where("date").equals(todayStart.getTime()).toArray(),
    ]);
    const checkedInHabitIds = new Set(todayCheckIns.map((c) => c.habitId));

    const items = [
      ...goals.map((g) => ({ id: g.id, title: g.title, dueDate: g.dueDate, status: g.status, kind: "goal" as const })),
      ...events.map((ev) => ({ id: ev.id, title: ev.title, startDate: ev.startDate, startTime: ev.startTime, reminders: ev.reminders, kind: "event" as const })),
      ...habits
        .filter((h) => !h.isArchived && h.reminderTime)
        .map((h) => ({
          id: h.id,
          title: h.name,
          reminderTime: h.reminderTime,
          checkedInToday: checkedInHabitIds.has(h.id),
          kind: "habit" as const,
        })),
    ];

    this.worker.postMessage({ type: "CHECK_REMINDERS", payload: { userEmail, items } });

    // Recurring payments that have come due (EMIs, rent): remind only, the user confirms in Finance.
    try {
      await notifyDuePayments(userEmail);
    } catch (e) {
      console.error("[ReminderManager] Due payments check failed:", e);
    }
  }

  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}

export const reminderWorkerManager = new ReminderWorkerManager();
