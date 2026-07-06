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
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Calendar, Pencil, Trash2 } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { priorityConfig, statusIcons } from "../constants";
import { GoalCardProps } from "../types";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
function formatCardDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function GoalCard({ goal, onEdit, onDelete }: GoalCardProps) {
  const [editLoading, setEditLoading] = useState(false);
  const pathname = usePathname();
  const priority = priorityConfig[goal.priority];
  const StatusIcon = statusIcons[goal.status];
  const isCompleted = goal.status === "completed";
  const displayDate = goal.dueDate || new Date(goal.createdAt).toString();

  useEffect(() => {
    setEditLoading(false);
  }, [pathname]);

  const progress = goal.progress ?? 0;
  const fullSegments = Math.floor(progress / 10);
  const hasPartial = progress % 10 > 0;

  return (
    <Card
      data-cy="goal-card"
      role="button"
      tabIndex={0}
      aria-label={`Edit ${goal.title}`}
      className={cn(
        "cursor-pointer transition-all hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        isCompleted && "opacity-70",
      )}
      onClick={() => {
        setEditLoading(true);
        onEdit(goal);
      }}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
          e.preventDefault();
          setEditLoading(true);
          onEdit(goal);
        }
      }}
    >
      <CardContent className="pt-3 flex flex-col gap-3">
        {/* Header: icon + status/priority | ghost progress number */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10">
              <StatusIcon className="size-4.5 text-primary" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-medium capitalize tracking-wide">
                {goal.status}
              </span>
              <span
                className={cn(
                  "text-[11px] rounded px-1.5 py-0.5 w-fit",
                  priority.className,
                )}
              >
                {priority.label} priority
              </span>
            </div>
          </div>
          <span
            className="text-5xl font-medium leading-none tracking-tight text-primary opacity-60 select-none"
            aria-hidden="true"
          >
            {progress}
          </span>
        </div>

        {/* Title + description */}
        <div>
          <h3
            className={cn(
              "text-[15px] font-medium leading-snug",
              isCompleted && "line-through text-muted-foreground",
            )}
          >
            {goal.title}
          </h3>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed line-clamp-2">
            {goal.description || "---"}
          </p>
        </div>

        {/* Segmented progress bar */}
        <div className="space-y-2">
          <div className="flex gap-0.5">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className={cn(
                  "h-1 flex-1 rounded-full",
                  i < fullSegments
                    ? "bg-primary"
                    : hasPartial && i === fullSegments
                      ? "bg-primary/40"
                      : "bg-primary/30",
                )}
              />
            ))}
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-medium">{progress}%</span>
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-border" />

        {/* Footer */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Calendar className="size-3" />
            <span>{formatCardDate(displayDate)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              data-cy="goal-edit-button"
              variant="ghost"
              size="icon"
              className="size-9 text-muted-foreground hover:text-foreground hover:bg-transparent!"
              onClick={(e) => {
                e.stopPropagation();
                setEditLoading(true);
                onEdit(goal);
              }}
              disabled={editLoading}
            >
              {editLoading ? (
                <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <Pencil className="size-3.5" />
              )}
              <span className="sr-only">Edit goal</span>
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  data-cy="goal-delete-trigger"
                  variant="ghost"
                  size="icon"
                  className="size-9 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Trash2 className="size-3.5" />
                  <span className="sr-only">Delete goal</span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete goal?</AlertDialogTitle>
                  <AlertDialogDescription>
                    &quot;{goal.title}&quot; and all its milestones and tasks
                    will be permanently deleted.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="flex-row justify-end">
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    data-cy="goal-confirm-delete"
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(goal.id);
                    }}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
