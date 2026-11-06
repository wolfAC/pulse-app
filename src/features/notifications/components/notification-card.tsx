"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn, capitalizeFirst } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import {
  Bell,
  BookOpen,
  Calendar,
  Heart,
  Repeat,
  Star,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import React from "react";
import { Notification } from "../types";

const CATEGORY_CONFIG = {
  goals: { icon: Target, color: "text-info" },
  finance: { icon: Wallet, color: "text-chart-2" },
  health: { icon: Heart, color: "text-chart-5" },
  productivity: {
    icon: TrendingUp,
    color: "text-chart-1",
  },
  performance: {
    icon: Star,
    color: "text-primary-emphasis",
  },
  habits: {
    icon: Repeat,
    color: "text-chart-3",
  },
  learning: {
    icon: BookOpen,
    color: "text-chart-4",
  },
  events: { icon: Calendar, color: "text-warning" },
  general: {
    icon: Bell,
    color: "text-muted-foreground",
  },
};

// Only medium/high priority are worth calling out; low stays quiet.
const PRIORITY_CONFIG = {
  low: null,
  medium: { label: "Medium priority", className: "text-warning" },
  high: { label: "High priority", className: "text-destructive" },
};

interface NotificationCardProps {
  notification: Notification;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
}

export const NotificationCard = React.memo(function NotificationCard({
  notification,
  onMarkRead,
  onDelete,
}: NotificationCardProps) {
  const config =
    CATEGORY_CONFIG[notification.category] || CATEGORY_CONFIG.general;
  const Icon = config.icon;

  const priority = PRIORITY_CONFIG[notification.priority];

  const linkClass =
    "rounded-sm text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  // Timeline item: no box. A thread line joins this item's icon to the next
  // one in the same day group (hidden on the last item).
  return (
    <article
      data-cy="notification-card"
      className="relative flex gap-3.5 pb-6 last:pb-0 before:absolute before:top-10 before:bottom-1.5 before:left-4 before:w-px before:-translate-x-1/2 before:bg-border last:before:hidden"
    >
      <div
        className={cn(
          "icon-tile relative size-8 rounded-full",
          !notification.read && "ring-2 ring-primary ring-offset-2 ring-offset-background",
        )}
      >
        <Icon className={cn("size-4", config.color)} aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1 pt-1">
        <div className="flex items-baseline gap-3">
          <h4
            className={cn(
              "min-w-0 flex-1 text-sm leading-snug tracking-tight",
              notification.read
                ? "font-medium text-foreground/75"
                : "font-semibold text-foreground",
            )}
          >
            {capitalizeFirst(notification.title)}
          </h4>
          <time
            dateTime={new Date(notification.createdAt).toISOString()}
            className="shrink-0 text-[11px] text-muted-foreground tabular-nums"
          >
            {formatDistanceToNow(new Date(notification.createdAt), {
              addSuffix: true,
            })}
          </time>
        </div>

        <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
          {capitalizeFirst(notification.message)}
        </p>

        <div className="mt-2 flex items-center gap-4">
          {!notification.read && (
            <button
              type="button"
              className={cn(linkClass, "text-primary-emphasis hover:text-primary")}
              onClick={() => onMarkRead(notification.id)}
              data-cy="mark-as-read-button"
            >
              Mark read
            </button>
          )}
          {notification.actionUrl && (
            <Link
              href={notification.actionUrl}
              className={cn(linkClass, "text-primary-emphasis hover:text-primary")}
            >
              View
            </Link>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                type="button"
                className={cn(linkClass, "text-muted-foreground hover:text-destructive")}
                aria-label="Delete notification"
                data-cy="delete-notification-button"
              >
                Delete
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete notification?</AlertDialogTitle>
                <AlertDialogDescription>
                  &quot;{notification.title}&quot; will be permanently deleted.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-row justify-end">
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  data-cy="confirm-delete-notification-button"
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => onDelete(notification.id)}
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {priority && (
            <span
              data-cy="notification-priority"
              className={cn(
                "ml-auto flex items-center gap-1.5 text-[11px] font-medium",
                priority.className,
              )}
            >
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              {priority.label}
            </span>
          )}
        </div>
      </div>
    </article>
  );
});
