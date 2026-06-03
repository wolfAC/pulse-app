"use client";

import { useMemo } from "react";
import { Notification } from "../types";
import { NotificationCard } from "./notification-card";

interface NotificationListProps {
  notifications: Notification[];
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
}

export const NotificationList = ({
  notifications,
  onMarkRead,
  onDelete,
}: NotificationListProps) => {
  // Group notifications by date
  const grouped = useMemo(() => {
    const groups: Record<string, Notification[]> = {};

    notifications.forEach(n => {
      const date = new Date(n.createdAt).toLocaleDateString("en-US", {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      });
      if (!groups[date]) groups[date] = [];
      groups[date].push(n);
    });

    return Object.entries(groups).sort((a, b) =>
      new Date(b[0]).getTime() - new Date(a[0]).getTime()
    );
  }, [notifications]);

  if (notifications.length === 0) return null;

  return (
    <div className="space-y-8 overflow-y-auto h-full overscroll-contain">
      {grouped.map(([date, items]) => (
        <div key={date} className="space-y-4">
          <div className="sticky top-0 z-10 py-2 bg-background/95 backdrop-blur-sm">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {date}
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {items.map(n => (
              <NotificationCard
                key={n.id}
                notification={n}
                onMarkRead={onMarkRead}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
