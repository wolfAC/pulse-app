import { Notification } from "@/db/types";
import { dueReminders, reminderMessage } from "@/features/events/lib/reminders";
import type { EventReminder } from "@/features/events/types";

type ReminderInput = {
  id: string;
  title: string;
  dueDate?: string;       // for goals
  startDate?: string;     // for events
  startTime?: string;     // for events, "HH:mm"
  reminders?: EventReminder[]; // for events
  status?: string;        // for goals
  reminderTime?: string;  // for habits, "HH:mm"
  checkedInToday?: boolean; // for habits
  kind: "goal" | "event" | "habit";
};

type NotificationInput = Omit<Notification, "id" | "createdAt" | "updatedAt" | "deleted" | "deletedAt" | "sourceDevice" | "syncVersion" | "normalizedTitle">;

self.onmessage = (e: MessageEvent) => {
  const { type, payload } = e.data;

  if (type === "CHECK_REMINDERS") {
    const { userEmail, items }: { userEmail: string; items: ReminderInput[] } = payload;

    const now = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(now.getDate() + 1);

    const notifications: NotificationInput[] = [];

    for (const item of items) {
      if (item.kind === "goal" && item.status === "active" && item.dueDate) {
        const due = new Date(item.dueDate);
        if (due <= tomorrow && due >= now) {
          notifications.push({
            userEmail,
            title: "Goal Reminder",
            message: `Your goal "${item.title}" is due soon!`,
            category: "goals",
            type: "reminder",
            priority: "medium",
            sourceId: item.id,
            read: false,
          });
        }
      }

      if (item.kind === "event" && item.startDate) {
        if (item.reminders && item.reminders.length > 0) {
          // The event's own reminders: one notification per reminder whose time has come.
          for (const fire of dueReminders({ id: item.id, title: item.title, startDate: item.startDate, startTime: item.startTime, reminders: item.reminders }, now.getTime())) {
            notifications.push({
              userEmail,
              title: "Event reminder",
              message: reminderMessage(item.title, fire),
              category: "events",
              type: "reminder",
              priority: "medium",
              sourceId: `event:${item.id}:${fire.offsetMin}`,
              actionUrl: "/events",
              read: false,
            });
          }
        } else {
          // Events saved before reminders existed keep the old heads-up inside 24h.
          const start = new Date(item.startDate);
          if (start <= tomorrow && start >= now) {
            notifications.push({
              userEmail,
              title: "Upcoming Event",
              message: `Don't forget about "${item.title}" starting soon.`,
              category: "events",
              type: "reminder",
              priority: "medium",
              sourceId: item.id,
              read: false,
            });
          }
        }
      }

      if (item.kind === "habit" && item.reminderTime && !item.checkedInToday) {
        const [h, m] = item.reminderTime.split(":").map(Number);
        const reminderMinutes = h * 60 + m;
        const nowMinutes = now.getHours() * 60 + now.getMinutes();
        if (nowMinutes >= reminderMinutes) {
          notifications.push({
            userEmail,
            title: "Habit Reminder",
            message: `Time to check in on "${item.title}".`,
            category: "habits",
            type: "reminder",
            priority: "medium",
            sourceId: item.id,
            read: false,
          });
        }
      }
    }

    self.postMessage({ type: "REMINDERS_READY", payload: { notifications } });
  }
};
