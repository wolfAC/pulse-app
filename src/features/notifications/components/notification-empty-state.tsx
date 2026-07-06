"use client";

import { Bell, LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

interface NotificationEmptyStateProps {
  onCreate?: () => void;
  title?: string;
  description?: string;
  icon?: LucideIcon;
}

export const NotificationEmptyState = ({
  onCreate,
  title = "No notifications",
  description = "Your inbox is empty. We'll let you know when there's something important to see.",
  icon = Bell,
}: NotificationEmptyStateProps) => {
  return (
    <EmptyState
      icon={icon}
      title={title}
      description={description}
      action={
        onCreate
          ? {
              label: "Test Notification",
              onClick: onCreate,
              dataCy: "create-test-notification",
            }
          : undefined
      }
    />
  );
};
