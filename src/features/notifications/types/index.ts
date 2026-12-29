export type NotificationType = "reminder" | "insight" | "warning" | "achievement" | "system";
export type NotificationCategory = "goals" | "finance" | "health" | "productivity" | "events" | "general" | "performance" | "habits" | "learning";
export type NotificationPriority = "low" | "medium" | "high";

export interface Notification {
  id: string;
  userEmail: string;
  title: string;
  message: string;
  type: NotificationType;
  category: NotificationCategory;
  read: boolean;
  priority: NotificationPriority;
  createdAt: number;
  scheduledFor?: string;
  sourceId?: string;
  actionUrl?: string;
}

export type NotificationStatus = "all" | "unread" | "read";

export interface NotificationFilter {
  status: NotificationStatus;
  category: NotificationCategory | "all";
  priority: NotificationPriority | "all";
}
