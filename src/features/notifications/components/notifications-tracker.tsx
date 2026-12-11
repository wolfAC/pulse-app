"use client";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { useAuth } from "@/providers/AuthProvider";
import { NotificationEmptyState } from "@/features/notifications/components/notification-empty-state";
import { NotificationFilters } from "@/features/notifications/components/notification-filter";
import { NotificationList } from "@/features/notifications/components/notification-list";
import { useNotifications } from "@/features/notifications/hooks/queries";
import {
  NotificationCategory,
  NotificationPriority,
} from "@/features/notifications/types";
import {
  useCreateNotification,
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "../hooks/mutations";
import { toast } from "@/hooks/use-toast";
import { useMobileContext } from "@/src/contexts/mobile-context";
import { Bell, CheckCheck } from "lucide-react";
import { NotificationsTrackerSkeleton } from "./notifications-tracker-skeleton";
import { useMemo, useState } from "react";

export function NotificationsTracker() {
  const { currentEmail } = useAuth();
  const { notifications, unreadCount, isLoading } = useNotifications({
    userEmail: currentEmail ?? undefined,
  });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const removeNotification = useDeleteNotification();
  const createNotification = useCreateNotification();
  const { isMobile } = useMobileContext();

  const [selectedStatus, setSelectedStatus] = useState<"all" | "unread" | "read">("all");
  const [selectedCategory, setSelectedCategory] = useState<
    NotificationCategory | "all"
  >("all");
  const [selectedPriority, setSelectedPriority] = useState<
    NotificationPriority | "all"
  >("all");

  const markAsRead = async (id: string) => {
    try {
      await markRead.mutateAsync(id);
      toast({ title: "Notification marked as read" });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update notification",
        description: error instanceof Error ? error.message : "Could not mark the notification as read.",
      });
    }
  };

  const markAllAsRead = async () => {
    if (!currentEmail) return;
    try {
      await markAllRead.mutateAsync(currentEmail);
      toast({ title: "All caught up", description: "All notifications marked as read." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update notifications",
        description: error instanceof Error ? error.message : "Could not mark notifications as read.",
      });
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await removeNotification.mutateAsync(id);
      toast({ title: "Notification deleted", description: "The notification has been removed." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to delete notification",
        description: error instanceof Error ? error.message : "Could not delete the notification.",
      });
    }
  };

  const handleTestNotification = async () => {
    if (!currentEmail) return;
    try {
      await createNotification.mutateAsync({
        title: "Test Notification",
        message: "This is a test of the notification system!",
        type: "system",
        category: "general",
        priority: "medium",
        read: false,
        userEmail: currentEmail,
      });
      toast({ title: "Test notification sent", description: "Check your notification list." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to send test notification",
        description: error instanceof Error ? error.message : "Could not create the notification.",
      });
    }
  };

  const filteredNotifications = useMemo(() => {
    if (!notifications) return [];
    return notifications.filter((n) => {
      const matchesStatus =
        selectedStatus === "all" ||
        (selectedStatus === "unread" ? !n.read : n.read);
      const matchesCategory =
        selectedCategory === "all" || n.category === selectedCategory;
      const matchesPriority =
        selectedPriority === "all" || n.priority === selectedPriority;
      return matchesStatus && matchesCategory && matchesPriority;
    });
  }, [notifications, selectedStatus, selectedCategory, selectedPriority]);

  const filters = (
    <NotificationFilters
      selectedStatus={selectedStatus}
      onStatusChange={setSelectedStatus}
      selectedCategory={selectedCategory}
      onCategoryChange={setSelectedCategory}
      selectedPriority={selectedPriority}
      onPriorityChange={setSelectedPriority}
    />
  );

  if (isLoading) return <NotificationsTrackerSkeleton />;

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6">
        <div className="flex items-start justify-between gap-2">
          <PageHeader
            title={
              <div className="flex items-center gap-2 flex-wrap">
                <div>Notifications</div>
                {unreadCount > 0 && (
                  <div className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-semibold tabular-nums">
                    {unreadCount} unread
                  </div>
                )}
              </div>
            }
            description="Manage your alerts and system reminders."
          />

          <Button
            variant="ghost"
            size={isMobile ? "icon" : "default"}
            className={isMobile ? "shrink-0" : "text-xs"}
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            title="Mark all as read"
            data-cy="mark-all-as-read-button"
          >
            {isMobile ? <CheckCheck className="size-4" /> : "Mark all as read"}
          </Button>
        </div >
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden no-scrollbar mt-4 px-4 lg:px-6">
        <div className="shrink-0">{filters}</div>
        {/* -mx/px: the unread ring sits 4px outside each icon; widen the
            scroll area into the page padding so it isn't clipped while the
            cards stay aligned with the filters. */}
        <div className="-mx-1.5 min-h-0 flex-1 overflow-y-auto overscroll-contain no-scrollbar px-1.5">
          {filteredNotifications.length > 0 ? (
            <NotificationList
              notifications={filteredNotifications}
              onMarkRead={markAsRead}
              onDelete={deleteNotification}
            />
          ) : (
            <NotificationEmptyState
              onCreate={process.env.NODE_ENV !== "production" ? handleTestNotification : undefined}
              title={selectedStatus === "unread" ? "No unread notifications" : "No notifications found"}
              description={selectedStatus === "unread" ? "You're all caught up!" : "Adjust your filters to find notifications."}
              icon={Bell}
              centered
            />
          )}
        </div>
      </div>
    </div>
  );
}
