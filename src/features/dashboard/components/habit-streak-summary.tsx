"use client";

import { useRouter } from "next/navigation";
import { Check, Flame } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { useHabits, useTodayCheckIns } from "@/features/habits/hooks/useHabits";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { cn } from "@/lib/utils";

const RING_R = 26;
const CIRCUMFERENCE = 2 * Math.PI * RING_R;

export function HabitStreakSummary() {
  const router = useRouter();
  const currentEmail = useCurrentEmail();
  const { habits, isLoading: habitsLoading } = useHabits(
    currentEmail ?? undefined,
  );
  const { checkInIds, isLoading: checkInsLoading } = useTodayCheckIns();
  const { result } = useAnalytics(currentEmail ?? undefined);

  if (habitsLoading || checkInsLoading) {
    return (
      <Card className="relative overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="size-9 rounded-lg shrink-0" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-16 w-full rounded-lg" />
          <div className="space-y-2 pt-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-5 w-full rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const activeHabits = habits.filter((h) => !h.isArchived);
  const total = activeHabits.length;
  const doneToday = activeHabits.filter((h) => checkInIds.has(h.id)).length;

  if (total === 0) {
    return (
      <Card data-cy="habit-streak-summary-card" className="h-full border-2 border-dashed shadow-none">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Today&apos;s Habits
          </CardTitle>
          <div className="flex size-9 items-center justify-center rounded-lg bg-orange-500/10">
            <Flame className="size-5 text-orange-500" />
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <EmptyState
            icon={Flame}
            bordered={false}
            title="No habits yet"
            description="Add a habit to start building your streak."
            action={{
              label: "Add Habit",
              onClick: () => router.push("/habits/add"),
              dataCy: "habit-streak-summary-add-habit",
            }}
            className="py-4 h-82"
          />
        </CardContent>
      </Card>
    );
  }

  const pct = Math.round((doneToday / total) * 100);
  const strokeOffset = CIRCUMFERENCE * (1 - pct / 100);
  const longestStreak = result?.habits?.longestCurrentStreak ?? 0;

  return (
    <Card
      data-cy="habit-streak-summary-card"
      className="relative overflow-hidden"
    >
      <div className="absolute inset-0 bg-linear-to-br from-orange-500/10 via-transparent to-transparent" />
      <CardHeader className="relative flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Today&apos;s Habits
        </CardTitle>
        <div className="flex size-9 items-center justify-center rounded-lg bg-orange-500/10">
          <Flame className="size-5 text-orange-500" />
        </div>
      </CardHeader>

      <CardContent className="relative space-y-4">
        {/* Ring + summary */}
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <svg
              width="64"
              height="64"
              viewBox="0 0 64 64"
              className="-rotate-90"
            >
              <circle
                cx="32"
                cy="32"
                r={RING_R}
                fill="none"
                className="stroke-muted-foreground/20"
                strokeWidth="4.5"
              />
              <circle
                cx="32"
                cy="32"
                r={RING_R}
                fill="none"
                className="stroke-orange-500 transition-[stroke-dashoffset] duration-500"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={strokeOffset}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-base font-bold leading-none">{pct}%</span>
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-2xl font-bold leading-tight tabular-nums">
              {doneToday}
              <span className="text-sm text-muted-foreground font-normal">
                /{total}
              </span>
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              habits done today
            </p>
            {longestStreak > 0 && (
              <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 px-2.5 py-0.5 text-xs font-medium text-orange-500">
                <Flame className="size-3" />
                {longestStreak}-day streak
              </div>
            )}
          </div>
        </div>

        {/* Habit list */}
        <div className="space-y-2 border-t border-border pt-3">
          {activeHabits.slice(0, 5).map((h) => {
            const isDone = checkInIds.has(h.id);
            return (
              <div key={h.id} className="flex items-center gap-2.5">
                <div
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-lg border transition-colors",
                    isDone
                      ? "border-orange-500 bg-orange-500"
                      : "border-muted-foreground/30",
                  )}
                >
                  {isDone && (
                    <Check className="size-2.5 text-white" strokeWidth={3} />
                  )}
                </div>
                <span
                  className={cn(
                    "flex-1 truncate text-sm",
                    !isDone && "text-muted-foreground",
                  )}
                >
                  {h.name}
                </span>
              </div>
            );
          })}
          {activeHabits.length > 5 && (
            <p className="pl-6 text-xs text-muted-foreground">
              +{activeHabits.length - 5} more
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
