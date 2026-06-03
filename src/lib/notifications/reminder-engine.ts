import { goalsRepo } from "@/repositories/goalsRepo";
import { BrowserNotifications } from "./browser-notifications";
import { eventsRepo } from "@/repositories/eventsRepo";
import { notificationsRepo } from "@/repositories/notificationsRepo";
import {
  NotificationCategory,
  NotificationPriority,
  NotificationType,
} from "@/features/notifications/types";

export const ReminderEngine = {
  /**
   * Main loop to check for reminders.
   * Should be called on app load and periodically.
   */
  async checkReminders(userEmail: string) {
    console.warn("[ReminderEngine] Checking for reminders...");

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
            await this.triggerNotification({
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
          await this.triggerNotification({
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

      // 3. Budget warnings would go here (e.g. check balance vs limit)
      // 4. Health medicine reminders would go here
    } catch (error) {
      console.error("[ReminderEngine] Error checking reminders:", error);
    }
  },

  async triggerNotification({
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
    category: NotificationCategory;
    type: NotificationType;
    priority: NotificationPriority;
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

    // 2. Attempt browser notification
    BrowserNotifications.send(title, {
      body: message,
      icon: "/favicon.ico",
    });
  },
};
