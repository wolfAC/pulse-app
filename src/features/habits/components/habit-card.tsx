import React from "react";
import { Habit } from "../types";
import { HabitStreakBadge } from "./habit-streak-badge";
import { HabitCheckInButton } from "./habit-check-in-button";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";

interface HabitCardProps {
  habit: Habit;
  isCheckedInToday: boolean;
  onCheckIn: () => void;
  onUndo: () => void;
  onEdit: (habit: Habit) => void;
  viewMode?: "grid" | "list";
}

export const HabitCard: React.FC<HabitCardProps> = ({
  habit,
  isCheckedInToday,
  onCheckIn,
  onUndo,
  onEdit,
  viewMode = "list",
}) => {
  return (
    <Card
      className={`p-4 transition-colors hover:border-primary/50 ${
        viewMode === "grid"
          ? "flex flex-col items-center text-center gap-4"
          : "flex items-center justify-between gap-4"
      }`}
    >
      <div
        className={`flex ${
          viewMode === "grid" ? "flex-col items-center gap-1" : "flex-col gap-1"
        }`}
      >
        <div className="flex items-center gap-2">
          <div
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: habit.color || "#cbd5e1" }}
          />
          <h3 className="font-semibold text-sm">{habit.name}</h3>
        </div>
        <div className="flex items-center gap-2">
          <HabitStreakBadge streak={habit.streak} />
          <span className="text-xs text-muted-foreground">
            {habit.frequency === "daily"
              ? "Daily"
              : habit.frequency === "weekly"
              ? "Weekly"
              : "Custom"}
          </span>
        </div>
      </div>

      <div
        className={`flex items-center gap-2 ${
          viewMode === "grid" ? "justify-center w-full pt-2" : ""
        }`}
      >
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => onEdit(habit)}
        >
          <Pencil className="w-3.5 h-3.5" />
        </Button>
        <HabitCheckInButton
          isCheckedIn={isCheckedInToday}
          onCheckIn={onCheckIn}
          onUndo={onUndo}
        />
      </div>
    </Card>
  );
};
