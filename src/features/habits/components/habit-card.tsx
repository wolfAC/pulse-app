import React from "react";
import { Habit } from "../types";
import { HabitCheckInButton } from "./habit-check-in-button";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Pencil, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

interface HabitCardProps {
  habit: Habit;
  isCheckedInToday: boolean;
  onCheckIn: () => void;
  onUndo: () => void;
  onEdit: (habit: Habit) => void;
  viewMode?: "grid" | "list";
  weekCompletions?: boolean[];
}

export const HabitCard: React.FC<HabitCardProps> = ({
  habit,
  isCheckedInToday,
  onCheckIn,
  onUndo,
  onEdit,
  weekCompletions = Array(7).fill(false),
}) => {
  const habitColor = habit.color || "#cbd5e1";

  return (
    <Card
      className="cursor-pointer transition-all hover:border-primary/50 hover:shadow-sm"
      onClick={() => onEdit(habit)}
    >
      <CardContent className="pt-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex size-9 items-center justify-center rounded-xl transition-colors"
              style={{ backgroundColor: `${habitColor}22` }}
            >
              <Zap className="size-4" style={{ color: habitColor }} />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground truncate">
                {habit.name}
              </p>
              <p className="text-lg font-semibold leading-tight">
                {habit.streak} day streak
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <HabitCheckInButton
              isCheckedIn={isCheckedInToday}
              onCheckIn={onCheckIn}
              onUndo={onUndo}
            />
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-foreground"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(habit);
              }}
            >
              <Pencil className="size-3.5" />
              <span className="sr-only">Edit habit</span>
            </Button>
          </div>
        </div>
        <div className="flex gap-1.5 items-end h-9">
          {weekCompletions.map((done, i) => (
            <div
              key={i}
              className="flex-1 flex flex-col justify-end h-full"
            >
              <div
                className="w-full rounded-sm transition-colors"
                style={{
                  backgroundColor: `${habitColor}22`,
                  height: `${(1 - (done ? 1 : 0)) * 100}%`
                }}
              />
              <div
                className="w-full rounded-sm transition-colors"
                style={{
                  backgroundColor: habitColor,
                  height: `${(done ? 1 : 0) * 100}%`
                }}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between -mt-1">
          {DAY_LABELS.map((d, i) => (
            <span
              key={i}
              className="text-[10px] text-muted-foreground flex-1 text-center"
            >
              {d}
            </span>
          ))}
        </div>
        <div className="h-px bg-border" />
        <div className="flex items-center gap-2">
           <Badge variant="secondary" className="font-medium text-[10px] px-1.5 py-0 text-muted-foreground/80">
              {habit.frequency === "daily"
                ? "Daily"
                : habit.frequency === "weekly"
                  ? "Weekly"
                  : "Custom"}
            </Badge>
            <p className="text-xs text-muted-foreground">
              {weekCompletions.filter(Boolean).length} completions this week
            </p>
        </div>
      </CardContent>
    </Card>
  );
};
