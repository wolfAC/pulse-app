"use client";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { useAppContext } from "@/contexts/app-context";
import { NotificationEmptyState } from "@/features/notifications/components/notification-empty-state";
import { NotificationFilters } from "@/features/notifications/components/notification-filter";
import { NotificationList } from "@/features/notifications/components/notification-list";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";
import {
  NotificationCategory,
  NotificationPriority,
} from "@/features/notifications/types";
import { notificationsRepo } from "@/repositories/notificationsRepo";
import { useMemo, useState } from "react";

export default function NotificationsPage() {
  const { currentEmail } = useAppContext();
  const { notifications, unreadCount, isLoading } = useNotifications({
    userEmail: currentEmail,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    NotificationCategory | "all"
  >("all");
  const [selectedPriority, setSelectedPriority] = useState<
    NotificationPriority | "all"
  >("all");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const markAsRead = async (id: string) => {
    await notificationsRepo.markAsRead(id);
  };

  const markAllAsRead = async () => {
    if (!currentEmail) return;
    await notificationsRepo.markAllAsRead(currentEmail);
  };

  const deleteNotification = async (id: string) => {
    await notificationsRepo.deleteNotification(id);
  };

  const handleTestNotification = async () => {
    if (!currentEmail) return;
    await notificationsRepo.createNotification({
      title: "Test Notification",
      message: "This is a test of the notification system!",
      type: "system",
      category: "general",
      priority: "medium",
      read: false,
      userEmail: currentEmail,
    });
  };

  const filteredNotifications = useMemo(() => {
    if (!notifications) return [];
    return notifications.filter((n) => {
      const matchesSearch =
        n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.message.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory =
        selectedCategory === "all" || n.category === selectedCategory;
      const matchesPriority =
        selectedPriority === "all" || n.priority === selectedPriority;
      const matchesUnread = !unreadOnly || !n.read;

      return (
        matchesSearch && matchesCategory && matchesPriority && matchesUnread
      );
    });
  }, [
    notifications,
    searchQuery,
    selectedCategory,
    selectedPriority,
    unreadOnly,
  ]);

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <PageHeader
            title="Notifications"
            description="Manage your alerts and system reminders."
          />
          <Button
            variant="ghost"
            className="text-xs"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
          >
            Mark all as read
          </Button>
        </div>
      </div>

      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
            {unreadCount > 0 && (
              <div className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                {unreadCount} unread
              </div>
            )}
          </div>
          <p className="text-muted-foreground">
            Manage your alerts and system reminders.
          </p>
        </div>
      </header>

      <NotificationFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedPriority={selectedPriority}
        onPriorityChange={setSelectedPriority}
        unreadOnly={unreadOnly}
        onUnreadToggle={setUnreadOnly}
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : filteredNotifications.length > 0 ? (
        <NotificationList
          notifications={filteredNotifications}
          onMarkRead={markAsRead}
          onDelete={deleteNotification}
        />
      ) : (
        <NotificationEmptyState onCreate={handleTestNotification} />
      )}
    </div>
  );
}
