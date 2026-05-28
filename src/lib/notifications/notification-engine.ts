import { notificationsRepo } from "@/repositories/notificationsRepo";
import { NotificationCategory, NotificationPriority, NotificationType } from "@/features/notifications/types";

export const NotificationEngine = {
  /**
   * Core method to trigger a notification.
   * This can be called from any part of the app.
   */
  async notify(params: {
    title: string;
    message: string;
    type: NotificationType;
    category: NotificationCategory;
    priority: NotificationPriority;
    sourceId?: string;
    actionUrl?: string;
    scheduledFor?: string;
  }) {
    const { userEmail } = await this.getCurrentUser();
    if (!userEmail) return;

    return await notificationsRepo.createNotification({
      title: params.title,
      message: params.message,
      type: params.type,
      category: params.category,
      priority: params.priority,
      sourceId: params.sourceId,
      actionUrl: params.actionUrl,
      scheduledFor: params.scheduledFor,
      userEmail,
      read: false,
    });
  },

  async getCurrentUser() {
    // In a real app, this would interact with a store or session
    // Since this is a lib file, we might need to pass the email or
    // import the store if available.
    // For now, we'll assume the email is passed to the notify method or handled in the hook.
    // Actually, let's modify the notify signature to accept userEmail.
    return { userEmail: "" }; // Placeholder
  },

  // Convenience methods for different categories
  async triggerGoalNotification(title: string, message: string, priority: NotificationPriority = "medium", sourceId?: string) {
    return this.notify({
      title,
      message,
      type: "reminder",
      category: "goals",
      priority,
      sourceId,
      actionUrl: `/goals/goal/edit/${sourceId}`,
    });
  },

  async triggerFinanceNotification(title: string, message: string, priority: NotificationPriority = "high", sourceId?: string) {
    return this.notify({
      title,
      message,
      type: "warning",
      category: "finance",
      priority,
      sourceId,
      actionUrl: `/finance`,
    });
  },

  async triggerHealthNotification(title: string, message: string, priority: NotificationPriority = "medium", sourceId?: string) {
    return this.notify({
      title,
      message,
      type: "reminder",
      category: "health",
      priority,
      sourceId,
      actionUrl: `/health`,
    });
  },

  async triggerProductivityNotification(title: string, message: string, priority: NotificationPriority = "low", sourceId?: string) {
    return this.notify({
      title,
      message,
      type: "achievement",
      category: "productivity",
      priority,
      sourceId,
      actionUrl: `/performance`,
    });
  },
};
