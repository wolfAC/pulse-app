import React, { useEffect, useState } from "react";
import { Habit } from "../types";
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
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Trash2, Zap } from "lucide-react";
import { usePathname } from "next/navigation";
import { cn, capitalizeFirst } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface HabitCardProps {
  habit: Habit;
  isCheckedInToday: boolean;
  onCheckIn: () => void;
  onUndo: () => void;
  onEdit: (habit: Habit) => void;
  onDelete: (id: string) => void;
  viewMode?: "grid" | "list";
  weekCompletions?: boolean[];
  isCheckInPending?: boolean;
}

export const HabitCard: React.FC<HabitCardProps> = ({
  habit,
  isCheckedInToday,
  onCheckIn,
  onUndo,
  onEdit,
  onDelete,
  weekCompletions = Array(7).fill(false),
  isCheckInPending = false,
}) => {
  const [editLoading, setEditLoading] = useState(false);
  const pathname = usePathname();
  const habitColor = habit.color || "#cbd5e1";
  // weekCompletions is the last 7 calendar days, oldest first, today last.
  const days = weekCompletions.map((done, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { done, label: WEEKDAYS[d.getDay()], isToday: i === weekCompletions.length - 1 };
  });
  const doneCount = weekCompletions.filter(Boolean).length;

  useEffect(() => {
    setEditLoading(false);
  }, [pathname]);

  const activate = () => { setEditLoading(true); onEdit(habit); };

  return (
    <Card className="card-tint rounded-3xl">
      <CardContent className="flex flex-col gap-4 pt-5">
        {/* Header: title | delete */}
        <div className="flex items-center gap-2">
          <Zap className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <button
            type="button"
            onClick={activate}
            disabled={editLoading}
            aria-label={`Edit ${habit.name}`}
            data-cy="habit-edit-trigger"
            className="min-w-0 flex-1 cursor-pointer rounded-lg text-left text-base font-medium leading-tight tracking-tight line-clamp-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {capitalizeFirst(habit.name)}
          </button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                aria-label="Delete habit"
                data-cy="habit-delete-trigger"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete habit?</AlertDialogTitle>
                <AlertDialogDescription>
                  &quot;{habit.name}&quot; and all its check-in history will be permanently deleted.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-row justify-end">
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => onDelete(habit.id)}
                  data-cy="habit-confirm-delete"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        {/* Streak figure */}
        <div data-cy="habit-streak">
          <p className="text-3xl font-medium tabular-nums">
            {habit.streak} <span className="text-lg">{habit.streak === 1 ? "day" : "days"}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            current streak
            {habit.longestStreak > 0 && (
              <>
                {" "}· best <span className="tabular-nums">{habit.longestStreak}</span>
              </>
            )}
          </p>
        </div>

        {/* Week strip */}
        <div
          role="list"
          aria-label={`Last 7 days, ${doneCount} done`}
          data-cy="habit-week-strip"
          className="grid grid-cols-7 gap-1.5"
        >
          {days.map((day, i) => (
            <div
              key={i}
              role="listitem"
              aria-label={`${day.label}: ${day.done ? "done" : "not done"}`}
              className="flex flex-col items-center gap-1"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "grid aspect-square w-full max-w-9 place-items-center rounded-lg border-2 transition-colors duration-200 ease-ios",
                  !day.done && (day.isToday ? "border-foreground/40" : "border-border"),
                )}
                style={day.done ? { backgroundColor: habitColor, borderColor: habitColor } : undefined}
              >
                {day.done && <Check className="size-4 text-white" strokeWidth={3} />}
              </span>
              <span className="text-xs text-muted-foreground" aria-hidden="true">{day.label}</span>
            </div>
          ))}
        </div>

        {/* Footer: count | check-in */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-sm text-muted-foreground tabular-nums">{doneCount} of 7 this week</p>
          <Button
            variant={isCheckedInToday ? "outline" : "default"}
            className="ml-auto"
            onClick={isCheckedInToday ? onUndo : onCheckIn}
            disabled={isCheckInPending}
            data-cy="habit-checkin-button"
          >
            {isCheckInPending ? (
              <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : isCheckedInToday ? (
              <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
            ) : null}
            {isCheckedInToday ? "Done · undo" : "Mark done"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
