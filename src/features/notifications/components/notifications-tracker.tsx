"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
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

type NotifTab = "all" | "unread" | "read";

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

  const [activeTab, setActiveTab] = useState<NotifTab>("all");
  const [selectedCategory, setSelectedCategory] = useState<
    NotificationCategory | "all"
  >("all");
  const [selectedPriority, setSelectedPriority] = useState<
    NotificationPriority | "all"
  >("all");

  const markAsRead = async (id: string) => {
    try {
      await markRead.mutateAsync(id);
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

  const baseFiltered = useMemo(() => {
    if (!notifications) return [];
    return notifications.filter((n) => {
      const matchesCategory =
        selectedCategory === "all" || n.category === selectedCategory;
      const matchesPriority =
        selectedPriority === "all" || n.priority === selectedPriority;
      return matchesCategory && matchesPriority;
    });
  }, [notifications, selectedCategory, selectedPriority]);

  const allNotifications = baseFiltered;
  const unreadNotifications = useMemo(
    () => baseFiltered.filter((n) => !n.read),
    [baseFiltered],
  );
  const readNotifications = useMemo(
    () => baseFiltered.filter((n) => n.read),
    [baseFiltered],
  );

  const tabs = [
    { value: "all" as NotifTab, label: `All (${allNotifications.length})` },
    {
      value: "unread" as NotifTab,
      label: `Unread (${unreadNotifications.length})`,
    },
    { value: "read" as NotifTab, label: `Read (${readNotifications.length})` },
  ];

  const filters = (
    <NotificationFilters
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
                  <div className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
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
            {isMobile ? <CheckCheck className="w-4 h-4" /> : "Mark all as read"}
          </Button>
        </div>

        <NavTabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as NotifTab)}
          tabs={tabs}
        />
      </div>

      <div className="flex-1 overflow-hidden no-scrollbar mt-4">
        <TabbedCarousel
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as NotifTab)}
          tabs={tabs}
        >
            {/* All */}
            <div className="h-full w-full overflow-y-auto no-scrollbar">
              {filters}
              {allNotifications.length > 0 ? (
                <NotificationList
                  notifications={allNotifications}
                  onMarkRead={markAsRead}
                  onDelete={deleteNotification}
                />
              ) : (
                <NotificationEmptyState onCreate={handleTestNotification} />
              )}
            </div>

            {/* Unread */}
            <div className="h-full w-full overflow-y-auto no-scrollbar">
              {filters}
              {unreadNotifications.length > 0 ? (
                <NotificationList
                  notifications={unreadNotifications}
                  onMarkRead={markAsRead}
                  onDelete={deleteNotification}
                />
              ) : (
                <EmptyState
                  icon={Bell}
                  title="No unread notifications"
                  description="You're all caught up!"
                  isLoading={false}
                />
              )}
            </div>

            {/* Read */}
            <div className="h-full w-full overflow-y-auto no-scrollbar">
              {filters}
              {readNotifications.length > 0 ? (
                <NotificationList
                  notifications={readNotifications}
                  onMarkRead={markAsRead}
                  onDelete={deleteNotification}
                />
              ) : (
                <EmptyState
                  icon={Bell}
                  title="No read notifications"
                  description="Notifications you've read will appear here."
                  isLoading={false}
                />
              )}
            </div>
          </TabbedCarousel>
      </div>
    </div>
  );
}
