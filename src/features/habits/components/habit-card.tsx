import React, { useEffect, useState } from "react";
import { Habit } from "../types";
import { HabitCheckInButton } from "./habit-check-in-button";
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
import { Badge } from "@/components/ui/badge";
import { Pencil, Trash2, Zap } from "lucide-react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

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

  useEffect(() => {
    setEditLoading(false);
  }, [pathname]);

  const activate = () => { setEditLoading(true); onEdit(habit); };

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={`Edit ${habit.name}`}
      className={cn(
        "cursor-pointer transition-all hover:border-primary/50 hover:shadow-sm",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      )}
      onClick={activate}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      }}
    >
      <CardContent className="pt-5 flex flex-col gap-3">
        {/* Header: icon + name/streak | edit + delete */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex size-9 items-center justify-center rounded-xl transition-colors"
              style={{ backgroundColor: `${habitColor}22` }}
            >
              <Zap className="size-4" style={{ color: habitColor }} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium leading-tight line-clamp-2">{habit.name}</p>
              <p className="text-xs text-muted-foreground">{habit.streak} day streak</p>
            </div>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-foreground hover:bg-transparent!"
              onClick={(e) => { e.stopPropagation(); setEditLoading(true); onEdit(habit); }}
              disabled={editLoading}
              data-cy="habit-edit-trigger"
            >
              {editLoading
                ? <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                : <Pencil className="size-3.5" />}
              <span className="sr-only">Edit habit</span>
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                  onClick={(e) => e.stopPropagation()}
                  data-cy="habit-delete-trigger"
                >
                  <Trash2 className="size-3.5" />
                  <span className="sr-only">Delete habit</span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onClick={(e) => e.stopPropagation()}>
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
                    onClick={(e) => { e.stopPropagation(); onDelete(habit.id); }}
                    data-cy="habit-confirm-delete"
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Weekly bars */}
        <div className="flex gap-1.5 items-end h-9">
          {weekCompletions.map((done, i) => (
            <div key={i} className="flex-1 flex flex-col justify-end h-full">
              <div
                className="w-full rounded-sm transition-colors"
                style={{ backgroundColor: `${habitColor}22`, height: `${(1 - (done ? 1 : 0)) * 100}%` }}
              />
              <div
                className="w-full rounded-sm transition-colors"
                style={{ backgroundColor: habitColor, height: `${(done ? 1 : 0) * 100}%` }}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between -mt-1">
          {DAY_LABELS.map((d, i) => (
            <span key={i} className="text-[10px] text-muted-foreground flex-1 text-center">{d}</span>
          ))}
        </div>

        {/* Divider */}
        <div className="h-px bg-border" />

        {/* Footer: frequency + completions | check-in */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="font-medium text-[10px] px-1.5 py-0 text-muted-foreground/80">
              {habit.frequency === "daily" ? "Daily" : habit.frequency === "weekly" ? "Weekly" : "Custom"}
            </Badge>
            <p className="text-xs text-muted-foreground">
              {weekCompletions.filter(Boolean).length} this week
            </p>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <HabitCheckInButton
              isCheckedIn={isCheckedInToday}
              onCheckIn={onCheckIn}
              onUndo={onUndo}
              isPending={isCheckInPending}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
