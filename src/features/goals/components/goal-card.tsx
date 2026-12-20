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
import { Ring } from "@/components/ui/ring";
import { Card, CardContent } from "@/components/ui/card";
import { cn, capitalizeFirst } from "@/lib/utils";
import { CalendarDays, Check, Flag, Trash2 } from "lucide-react";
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
  const milestoneTotal = goal.milestones?.length ?? 0;
  const milestoneDone = goal.milestones?.filter((m) => m.completed).length ?? 0;

  return (
    <Card
      data-cy="goal-card"
      role="button"
      tabIndex={0}
      aria-label={`Edit ${goal.title}`}
      className="card-tint pressable cursor-pointer rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
      <CardContent className="flex flex-col gap-4 pt-4">
        {/* Header: title + delete */}
        <div className="flex items-center gap-2">
          <Flag className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <h3
            className={cn(
              "min-w-0 flex-1 text-base font-medium leading-snug tracking-tight",
              !isActive && "text-foreground/75",
            )}
          >
            {capitalizeFirst(goal.title)}
          </h3>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                data-cy="goal-delete-trigger"
                variant="ghost"
                size="icon"
                className="shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10!"
                aria-label="Delete goal"
                onClick={(e) => e.stopPropagation()}
              >
                <Trash2 className="size-4" aria-hidden="true" />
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

        {goal.description && (
          <p className="line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
            {capitalizeFirst(goal.description)}
          </p>
        )}

        {/* Ring + figure + action */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div
            role="progressbar"
            aria-label="Goal progress"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <Ring value={progress} size={88} strokeWidth={10} label={`${progress} percent of the goal reached`}>
              <b className="text-xl font-medium tabular-nums">{progress}%</b>
            </Ring>
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-medium tabular-nums">
              {milestoneTotal > 0 ? `${milestoneDone} of ${milestoneTotal}` : `${progress}%`}
            </p>
            <p className="text-sm text-muted-foreground">
              {milestoneTotal > 0 ? "milestones done" : "complete"}
            </p>
          </div>
          {isActive && (
            <Button
              data-cy="goal-edit-button"
              className="ml-auto"
              onClick={(e) => {
                e.stopPropagation();
                setEditLoading(true);
                onEdit(goal);
              }}
              disabled={editLoading}
            >
              Update progress
            </Button>
          )}
        </div>

        {/* Meta: status/priority pill + due date */}
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {isCompleted ? (
            <Badge variant="success">
              <Check aria-hidden="true" />
              Completed
            </Badge>
          ) : goal.status === "abandoned" ? (
            <Badge variant="neutral">Abandoned</Badge>
          ) : (
            <Badge variant={goal.priority === "high" ? "soft" : "neutral"}>{priority.label} priority</Badge>
          )}
          <span className="flex items-center gap-1 tabular-nums">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {goal.dueDate ? "Due " : "Created "}
            {formatCardDate(displayDate)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
