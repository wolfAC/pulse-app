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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import {
  Bell,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Heart,
  Repeat,
  Star,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import React from "react";
import { Notification } from "../types";

const CATEGORY_CONFIG = {
  goals: { icon: Target, color: "text-blue-500", bg: "bg-blue-500/10" },
  finance: { icon: Wallet, color: "text-green-500", bg: "bg-green-500/10" },
  health: { icon: Heart, color: "text-red-500", bg: "bg-red-500/10" },
  productivity: {
    icon: TrendingUp,
    color: "text-purple-500",
    bg: "bg-purple-500/10",
  },
  performance: {
    icon: Star,
    color: "text-amber-500",
    bg: "bg-amber-500/10",
  },
  habits: {
    icon: Repeat,
    color: "text-teal-500",
    bg: "bg-teal-500/10",
  },
  learning: {
    icon: BookOpen,
    color: "text-sky-500",
    bg: "bg-sky-500/10",
  },
  events: { icon: Calendar, color: "text-orange-500", bg: "bg-orange-500/10" },
  general: { icon: Bell, color: "text-gray-500", bg: "bg-gray-500/10" },
};

const PRIORITY_CONFIG = {
  low: "bg-muted-foreground",
  medium: "bg-warning",
  high: "bg-destructive",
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

  return (
    <Card
      data-cy="notification-card"
      className={cn(
        "relative overflow-hidden transition-all hover:shadow-sm hover:border-border/80",
        !notification.read && "ring-1 ring-primary/20 bg-primary/5",
      )}
    >
      <CardContent className="p-4 flex gap-4">
        <div className="flex flex-col items-center gap-2 min-w-12">
          <div
            className={cn(
              "size-10 rounded-full flex items-center justify-center shrink-0",
              config.bg,
            )}
          >
            <Icon className={cn("size-5", config.color)} />
          </div>
        </div>

        <div className="flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Badge
                  variant="secondary"
                  className="text-xs font-medium px-1.5 py-0"
                >
                  {notification.category}
                </Badge>
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="size-3" />
                  {formatDistanceToNow(new Date(notification.createdAt), {
                    addSuffix: true,
                  })}
                </span>
              </div>
              <h4
                className={cn(
                  "font-semibold text-sm leading-tight",
                  !notification.read && "text-foreground",
                )}
              >
                {notification.title}
              </h4>
            </div>
            <div className="flex items-center gap-1">
              <div
                role="img"
                aria-label={`${notification.priority.charAt(0).toUpperCase()}${notification.priority.slice(1)} priority`}
                className={cn(
                  "size-2 rounded-full",
                  PRIORITY_CONFIG[notification.priority],
                )}
                title={`Priority: ${notification.priority}`}
              />
            </div>
          </div>

          <p
            className={cn(
              "text-xs text-muted-foreground line-clamp-2 leading-relaxed",
              !notification.read && "text-foreground/80",
            )}
          >
            {notification.message}
          </p>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              {!notification.read && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="px-2 text-[10px] gap-1 hover:bg-primary/10 hover:text-primary"
                  onClick={() => onMarkRead(notification.id)}
                  data-cy="mark-as-read-button"
                >
                  <Check className="size-3" />
                  Mark as read
                </Button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:text-destructive hover:bg-transparent!"
                    aria-label="Delete notification"
                    data-cy="delete-notification-button"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete notification?</AlertDialogTitle>
                    <AlertDialogDescription>
                      &quot;{notification.title}&quot; will be permanently
                      deleted.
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
              {notification.actionUrl && (
                <Button
                  variant="outline"
                  size="sm"
                  className="px-2 text-[10px]"
                  asChild
                >
                  <Link href={notification.actionUrl}>View</Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});
