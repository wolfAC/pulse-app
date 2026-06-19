"use client";

import { Bell } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

interface NotificationEmptyStateProps {
  onCreate?: () => void;
}

export const NotificationEmptyState = ({ onCreate }: NotificationEmptyStateProps) => {
  return (
    <EmptyState
      icon={Bell}
      title="No notifications"
      description="Your inbox is empty. We'll let you know when there's something important to see."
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
