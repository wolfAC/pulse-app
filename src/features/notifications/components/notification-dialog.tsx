"use client";

import { formatDistanceToNow } from "date-fns";
import { Check, ArrowRight } from "lucide-react";
import Link from "next/link";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogDescription, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { capitalizeFirst } from "@/lib/utils";
import { Notification } from "../types";

interface NotificationDialogProps {
  notification: Notification;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
}

/** One alert in full, with what can be done about it. */
export function NotificationDialog({ notification, onClose, onMarkRead, onDelete }: NotificationDialogProps) {
  const { id, title, message, category, priority, read, actionUrl, createdAt } = notification;
  return (
    <ResponsiveDialog open onOpenChange={onClose}>
      <ResponsiveDialogContent data-cy="notification-dialog">
        <ResponsiveDialogHeader>
          <DialogTitle>{capitalizeFirst(title)}</DialogTitle>
          <ResponsiveDialogDescription>{capitalizeFirst(message)}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 text-muted-foreground">
          <p>{capitalizeFirst(category)}, {formatDistanceToNow(createdAt, { addSuffix: true })}</p>
          {priority !== "low" && <p data-cy="notification-priority">{capitalizeFirst(priority)} priority</p>}
        </div>

        <ResponsiveDialogFooter>
          {actionUrl && (
            <Button asChild size="lg">
              <Link href={actionUrl}>View<ArrowRight aria-hidden="true" /></Link>
            </Button>
          )}
          {!read && (
            <Button
              variant={actionUrl ? "outline" : "default"}
              size="lg"
              icon={actionUrl ? undefined : <Check />}
              onClick={() => {
                onMarkRead(id);
                onClose();
              }}
              data-cy="mark-as-read-button"
            >
              Mark read
            </Button>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" aria-label="Dismiss notification" data-cy="delete-notification-button">Dismiss</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete notification?</AlertDialogTitle>
                <AlertDialogDescription>&quot;{title}&quot; will be permanently deleted.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction
                  tone="danger"
                  data-cy="confirm-delete-notification-button"
                  onClick={() => {
                    onDelete(id);
                    onClose();
                  }}
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
