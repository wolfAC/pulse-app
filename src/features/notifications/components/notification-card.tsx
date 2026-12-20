"use client";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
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
const PRIORITY_CONFIG: Record<
  Notification["priority"],
  { label: string; variant: "warning" | "danger" } | null
> = {
  low: null,
  medium: { label: "Medium priority", variant: "warning" },
  high: { label: "High priority", variant: "danger" },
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
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const config =
    CATEGORY_CONFIG[notification.category] || CATEGORY_CONFIG.general;
  const Icon = config.icon;

  const priority = PRIORITY_CONFIG[notification.priority];

  // Timeline item: a thread line joins this item's icon to the next one in the
  // same day group (hidden on the last item).
  return (
    <article
      data-cy="notification-card"
      className="relative flex gap-3.5 pb-6 last:pb-0 before:absolute before:top-12 before:bottom-1.5 before:left-5 before:w-px before:-translate-x-1/2 before:bg-border last:before:hidden"
    >
      <div
        className={cn(
          "relative grid size-10 shrink-0 place-items-center rounded-full bg-foreground/6",
          !notification.read && "ring-2 ring-primary ring-offset-2 ring-offset-background",
        )}
      >
        <Icon className={cn("size-5", config.color)} aria-hidden="true" />
      </div>

      <div className="card-tint min-w-0 flex-1 rounded-3xl border bg-card p-4 text-card-foreground">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h4 className="min-w-0 text-base font-medium wrap-break-word">
            {capitalizeFirst(notification.title)}
          </h4>
          {!notification.read && (
            <Badge variant="soft" data-cy="notification-unread">
              Unread
            </Badge>
          )}
          {priority && (
            <Badge variant={priority.variant} data-cy="notification-priority">
              {priority.label}
            </Badge>
          )}
        </div>
        <time
          dateTime={new Date(notification.createdAt).toISOString()}
          className="mt-0.5 block text-xs text-muted-foreground tabular-nums"
        >
          {formatDistanceToNow(new Date(notification.createdAt), {
            addSuffix: true,
          })}
        </time>

        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-foreground">
          {capitalizeFirst(notification.message)}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {notification.actionUrl && (
            <Link href={notification.actionUrl} className={buttonVariants()}>
              View
            </Link>
          )}
          {!notification.read && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onMarkRead(notification.id)}
              data-cy="mark-as-read-button"
            >
              Mark read
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:text-destructive sm:ml-auto"
            aria-label="Dismiss notification"
            data-cy="delete-notification-button"
            onClick={() => setDeleteOpen(true)}
          >
            Dismiss
          </Button>
          <ResponsiveDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <ResponsiveDialogContent showCloseButton={false}>
              <ResponsiveDialogHeader className="pt-4">
                <DialogTitle>Delete notification?</DialogTitle>
                <ResponsiveDialogDescription>
                  &quot;{notification.title}&quot; will be permanently deleted.
                </ResponsiveDialogDescription>
              </ResponsiveDialogHeader>
              <ResponsiveDialogFooter className="flex-row gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setDeleteOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  data-cy="confirm-delete-notification-button"
                  onClick={() => {
                    setDeleteOpen(false);
                    onDelete(notification.id);
                  }}
                >
                  Delete
                </Button>
              </ResponsiveDialogFooter>
            </ResponsiveDialogContent>
          </ResponsiveDialog>
        </div>
      </div>
    </article>
  );
});
