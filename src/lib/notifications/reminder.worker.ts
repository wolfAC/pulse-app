import { goalsRepo } from "@/repositories/goalsRepo";
import { eventsRepo } from "@/repositories/eventsRepo";
import { notificationsRepo } from "@/repositories/notificationsRepo";
import { Notification } from "@/db/types";

/**
 * Worker for the Reminder Engine.
 * Handles database scanning and creates in-app notifications.
 * Use a separate file for the worker logic to ensure it's not bundled with the main app.
 */
self.onmessage = async (e: MessageEvent) => {
  const { type, payload } = e.data;

  if (type === "CHECK_REMINDERS") {
    const { userEmail } = payload;
    console.warn("[ReminderWorker] Checking for reminders...");

    const now = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(now.getDate() + 1);

    try {
      // 1. Check Goals nearing due date
      const goals = await goalsRepo.getHabitGoals(userEmail);
      for (const goal of goals) {
        if (goal.status === "active" && goal.dueDate) {
          const dueDate = new Date(goal.dueDate);
          if (dueDate <= tomorrow && dueDate >= now) {
            await triggerNotification({
              title: "Goal Reminder",
              message: `Your goal "${goal.title}" is due soon!`,
              category: "goals",
              type: "reminder",
              priority: "medium",
              sourceId: goal.id,
              userEmail,
            });
          }
        }
      }

      // 2. Check upcoming Events
      const events = await eventsRepo.getEvents(userEmail);
      for (const event of events) {
        const start = new Date(event.startDate);
        if (start <= tomorrow && start >= now) {
          await triggerNotification({
            title: "Upcoming Event",
            message: `Don't forget about "${event.title}" starting soon.`,
            category: "events",
            type: "reminder",
            priority: "medium",
            sourceId: event.id,
            userEmail,
          });
        }
      }

      self.postMessage({ type: "CHECK_COMPLETE", payload: { success: true } });
    } catch (error) {
      console.error("[ReminderWorker] Error checking reminders:", error);
      self.postMessage({
        type: "CHECK_ERROR",
        payload: { error: String(error) },
      });
    }
  }
};

async function triggerNotification({
  title,
  message,
  category,
  type,
  priority,
  sourceId,
  userEmail,
}: {
  title: string;
  message: string;
  category: Notification["category"];
  type: Notification["type"];
  priority: Notification["priority"];
  sourceId?: string;
  userEmail: string;
}) {
  // 1. Create in-app notification in DB
  await notificationsRepo.createNotification({
    title,
    message,
    type,
    category,
    priority,
    sourceId,
    userEmail,
    read: false,
  });

  // 2. Request main thread to trigger browser notification
  self.postMessage({
    type: "TRIGGER_BROWSER_NOTIFICATION",
    payload: { title, message },
  });
}
