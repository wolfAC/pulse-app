"use client";

import React from "react";
import { Flame } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useHabits } from "@/features/habits/hooks/useHabits";
import { useTodayCheckIns } from "@/features/habits/hooks/useHabits";
import { useCurrentEmail } from "@/hooks/use-auth-email";

export function HabitStreakSummary() {
  const currentEmail = useCurrentEmail();
  const { habits, isLoading: habitsLoading } = useHabits(currentEmail ?? undefined);
  const { checkInIds, isLoading: checkInsLoading } = useTodayCheckIns();

  if (habitsLoading || checkInsLoading) {
    return <div className="h-24 w-full animate-pulse rounded-xl bg-muted" />;
  }

  const activeHabits = habits.filter(h => !h.isArchived);
  const total = activeHabits.length;
  const doneToday = activeHabits.filter(h => checkInIds.has(h.id)).length;

  if (total === 0) return null;

  return (
    <Card className="p-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-full bg-orange-500/10 text-orange-500">
          <Flame className="size-5" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-medium">Today's Habits</span>
          <span className="text-xs text-muted-foreground">
            {doneToday} of {total} habits completed
          </span>
        </div>
      </div>
      <div className="text-right">
        <span className="text-2xl font-bold">
          {Math.round((doneToday / total) * 100)}%
        </span>
      </div>
    </Card>
  );
}
