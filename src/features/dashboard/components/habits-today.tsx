"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Row, Stat } from "@/components/ui/plate-parts";
import { useHabits, useTodayCheckIns } from "@/features/habits/hooks/queries";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { capitalizeFirst } from "@/lib/utils";

export function HabitsToday() {
  const router = useRouter();
  // Read live: the analytics are only worked out when the app starts, so a habit ticked since then would be missing.
  const { habits, isLoading: habitsLoading } = useHabits(useCurrentEmail());
  const { checkInIds, isLoading: checkInsLoading } = useTodayCheckIns();
  if (habitsLoading || checkInsLoading) return null;

  const active = habits.filter((h) => !h.isArchived);
  const done = active.filter((h) => checkInIds.has(h.id)).length;
  const best = [...active].sort((a, b) => b.streak - a.streak)[0];

  return (
    <div data-cy="habit-streak-summary-card">
      {best ? (
        <Stat
          data-cy="home-habits"
          label="Habits today"
          sub={best.streak > 0 ? `best streak ${best.streak} ${best.streak === 1 ? "day" : "days"}, ${capitalizeFirst(best.name)}` : "No streak yet"}
          value={`${done} of ${active.length}`}
          level={done / active.length}
        />
      ) : (
        <Row
          title="No habits yet"
          sub="Add a habit to start building your streak."
          end={
            <Button variant="outline" size="sm" onClick={() => router.push("/habits/add")} data-cy="habit-streak-summary-add-habit">
              Add habit
            </Button>
          }
        />
      )}
    </div>
  );
}
