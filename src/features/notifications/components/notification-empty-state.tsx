"use client";

import { Button } from "@/components/ui/button";
import { Bell } from "lucide-react";

interface NotificationEmptyStateProps {
  onCreate?: () => void;
}

export const NotificationEmptyState = ({ onCreate }: NotificationEmptyStateProps) => {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center space-y-4 border-2 border-dashed rounded-3xl">
      <div className="p-4 rounded-full bg-secondary text-muted-foreground">
        <Bell className="size-12" />
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-semibold">No notifications</h3>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
          Your inbox is empty. We'll let you know when there's something important to see.
        </p>
      </div>
      {onCreate && (
        <Button variant="outline" onClick={onCreate}>
          Test Notification
        </Button>
      )}
    </div>
  );
};
