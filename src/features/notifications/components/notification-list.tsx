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
    const groups: Record<string, { label: string; items: Notification[] }> = {};

    notifications.forEach(n => {
      const d = new Date(n.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const label = `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
      if (!groups[key]) groups[key] = { label, items: [] };
      groups[key].items.push(n);
    });

    return Object.entries(groups)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([, group]) => group);
  }, [notifications]);

  if (notifications.length === 0) return null;

  return (
    <div className="space-y-8">
      {grouped.map(({ label, items }) => (
        <div key={label} className="space-y-4">
          <div className="glass sticky top-0 z-10 py-2">
            <h3 className="text-xs font-medium text-muted-foreground tabular-nums">
              {label}
            </h3>
          </div>
          <div className="flex flex-col">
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
