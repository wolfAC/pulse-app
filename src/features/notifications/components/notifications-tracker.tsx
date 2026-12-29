"use client";

import { formatDistanceToNow } from "date-fns";
import { Bell, BookOpen, Calendar, CheckCheck, Heart, ListFilter, Repeat2, Star, Target, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { useState } from "react";

import { usePop, usePopOpen } from "@/hooks/use-pop";
import { PlateScreen } from "@/components/layout/plate-screen";
import { PageTitle } from "@/features/settings/components/page-title";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Block, Row } from "@/components/ui/plate-parts";
import { ScreenSkeleton } from "@/components/ui/screen-skeleton";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { toast } from "@/hooks/use-toast";
import { capitalizeFirst, cn } from "@/lib/utils";
import { useNotifications } from "../hooks/queries";
import {
  useCreateNotification,
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "../hooks/mutations";
import { Notification, NotificationCategory, NotificationFilter } from "../types";
import { NotificationDialog } from "./notification-dialog";
import { NotificationFilters } from "./notification-filter";

const ICONS: Record<NotificationCategory, LucideIcon> = {
  goals: Target,
  finance: Wallet,
  health: Heart,
  productivity: TrendingUp,
  performance: Star,
  habits: Repeat2,
  learning: BookOpen,
  events: Calendar,
  general: Bell,
};

const NO_FILTER: NotificationFilter = { status: "all", category: "all", priority: "all" };

export function NotificationsTracker() {
  const currentEmail = useCurrentEmail();
  const { notifications, unreadCount, isLoading } = useNotifications({
    userEmail: currentEmail ?? undefined,
  });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const removeNotification = useDeleteNotification();
  const createNotification = useCreateNotification();

  const [filter, setFilter] = useState<NotificationFilter>(NO_FILTER);
  const [filterOpen, setFilterOpen] = usePopOpen("filter");
  const [openId, setOpenId] = usePop("alert");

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

  const shown = notifications.filter(
    (n) =>
      (filter.status === "all" || (filter.status === "unread") === !n.read) &&
      (filter.category === "all" || n.category === filter.category) &&
      (filter.priority === "all" || n.priority === filter.priority),
  );
  const open = notifications.find((n) => n.id === openId);
  const filtered = filter.status !== "all" || filter.category !== "all" || filter.priority !== "all";

  if (isLoading) return <ScreenSkeleton />;

  const newest = [...shown].sort((a, b) => b.createdAt - a.createdAt);
  const groups = [
    { title: "New", items: newest.filter((n) => !n.read) },
    { title: "Earlier", items: newest.filter((n) => n.read) },
  ].filter((g) => g.items.length);

  const row = (n: Notification) => (
    <Row
      key={n.id}
      data-cy="notification-card"
      icon={ICONS[n.category] ?? Bell}
      title={<span className={cn(n.type === "warning" && !n.read && "text-destructive")}>{capitalizeFirst(n.title)}</span>}
      sub={
        <>
          {n.message && <span className="line-clamp-2">{n.message}</span>}
          <time dateTime={new Date(n.createdAt).toISOString()}>{formatDistanceToNow(n.createdAt, { addSuffix: true })}</time>
          {!n.read && <span className="sr-only" data-cy="notification-unread">Unread</span>}
        </>
      }
      onOpen={() => setOpenId(n.id)}
      openCy="notification-open"
    />
  );

  return (
    <PlateScreen
      heading={groups[0]?.title ?? "Alerts"}
      single
      tools={
        <>
          <Button variant="ghost" size="icon" aria-label="Filter alerts" data-active={filtered || undefined} onClick={() => setFilterOpen(true)} data-cy="notification-filter-button">
            <ListFilter aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Mark all as read" title="Mark all as read" onClick={markAllAsRead} disabled={unreadCount === 0} data-cy="mark-all-as-read-button">
            <CheckCheck aria-hidden="true" />
          </Button>
        </>
      }
    >
      <PageTitle sub="Reminders and updates" phoneOnly />
      {groups.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filtered ? "No notifications found" : "No notifications"}
          description={filtered ? "Change the filter to find notifications." : "You're all caught up."}
          action={process.env.NODE_ENV !== "production" ? { label: "Test Notification", onClick: handleTestNotification, dataCy: "create-test-notification" } : undefined}
        />
      ) : (
        groups.map((group, i) => (
          <Block key={group.title} title={group.title} lifted={i === 0}>
            {group.items.map(row)}
          </Block>
        ))
      )}
      <NotificationFilters open={filterOpen} onOpenChange={setFilterOpen} value={filter} onChange={setFilter} />
      {open && <NotificationDialog notification={open} onClose={() => setOpenId(null)} onMarkRead={markAsRead} onDelete={deleteNotification} />}
    </PlateScreen>
  );
}
