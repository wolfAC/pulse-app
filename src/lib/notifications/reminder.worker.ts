import { goalsRepo } from "@/repositories/goalsRepo";
import { eventsRepo } from "@/repositories/eventsRepo";
import { notificationsRepo } from "@/repositories/notificationsRepo";

/**
 * Worker for the Reminder Engine.
 * Handles database scanning and creates in-app notifications.
 */
self.onmessage = async (e: MessageEvent) => {
  const { type, payload } = e.data;

  if (type === "CHECK_REMINDERS") {
    const { userEmail } = payload;
    console.log("[ReminderWorker] Checking for reminders...");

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
      self.postMessage({ type: "CHECK_ERROR", payload: { error: String(error) } });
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
  category: string;
  type: string;
  priority: string;
  sourceId?: string;
  userEmail: string;
}) {
  // 1. Create in-app notification in DB
  await notificationsRepo.createNotification({
    title,
    message,
    type: type as any,
    category: category as any,
    priority: priority as any,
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
