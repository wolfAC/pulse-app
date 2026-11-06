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
import { cn, capitalizeFirst } from "@/lib/utils";
import { Check, Pencil, Trash2 } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { priorityConfig } from "../constants";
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
  const isCompleted = goal.status === "completed";
  const isActive = goal.status === "active";
  const displayDate = goal.dueDate || new Date(goal.createdAt).toString();

  useEffect(() => {
    setEditLoading(false);
  }, [pathname]);

  const progress = goal.progress ?? 0;

  return (
    <Card
      data-cy="goal-card"
      role="button"
      tabIndex={0}
      aria-label={`Edit ${goal.title}`}
      className="pressable cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
      <CardContent className="flex flex-col pt-4">
        {/* Title + progress % */}
        <div className="flex items-baseline gap-3">
          <h3
            className={cn(
              "min-w-0 flex-1 text-[0.9375rem] font-semibold tracking-tight leading-snug",
              !isActive && "text-foreground/75",
            )}
          >
            {capitalizeFirst(goal.title)}
          </h3>
          <span className="shrink-0 text-[0.9375rem] font-semibold tabular-nums">
            {progress}%
          </span>
        </div>
        {goal.description && (
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
            {capitalizeFirst(goal.description)}
          </p>
        )}

        <div
          role="progressbar"
          aria-label="Goal progress"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-4 h-1.5 overflow-hidden rounded-full bg-foreground/[0.07]"
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-500",
              isCompleted ? "bg-success" : "bg-primary",
            )}
            style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
          />
        </div>

        {/* Meta: status/priority · due date, then actions */}
        <div className="mt-3.5 flex items-center gap-2 text-[11.5px] text-muted-foreground">
          {isCompleted ? (
            <span className="flex items-center gap-1 font-medium text-success">
              <Check className="size-3" aria-hidden="true" />
              Completed
            </span>
          ) : goal.status === "abandoned" ? (
            <span className="font-medium">Abandoned</span>
          ) : (
            <span className={cn("flex items-center gap-1.5 font-medium", priority.className)}>
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              {priority.label}
            </span>
          )}
          <span aria-hidden="true" className="size-0.5 rounded-full bg-muted-foreground/60" />
          <span className="tabular-nums">
            {goal.dueDate ? "Due " : "Created "}
            {formatCardDate(displayDate)}
          </span>
          <div className="ml-auto flex items-center gap-0.5">
            <Button
              data-cy="goal-edit-button"
              variant="ghost"
              size="icon"
              className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/[0.06]!"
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
                  className="size-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10!"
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
