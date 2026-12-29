"use client";

import { Bars, Block } from "@/components/ui/plate-parts";
import { useHabits, useWeekCheckIns } from "@/features/habits/hooks/queries";
import { useHealth } from "@/features/health/hooks/queries";
import { useAreaOn } from "@/features/navigation/hooks/use-area-on";
import { useCurrentEmail } from "@/hooks/use-auth-email";

/** What was done on each of the last seven days: habit check-ins, medicines and workouts. */
export function WeeklyActivityChart() {
  const email = useCurrentEmail();
  const isOn = useAreaOn();
  const { habits: allHabits } = useHabits(email);
  const habits = isOn("habits") ? allHabits : [];
  const { checkInDatesByHabit } = useWeekCheckIns(habits.filter((h) => !h.isArchived).map((h) => h.id));
  const health = useHealth({ userEmail: email });
  const { workouts, medicineLogs } = isOn("health") ? health : { workouts: [], medicineLogs: [] };

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const sameDay = (ms: number, day: Date) => new Date(ms).toDateString() === day.toDateString();
  const data = days.map((day, i) => ({
    label: day.toLocaleDateString("en-GB", { weekday: "short" }),
    value:
      [...checkInDatesByHabit.values()].filter((dates) => dates.has(day.getTime())).length +
      workouts.filter((w) => sameDay(w.createdAt, day)).length +
      medicineLogs.filter((l) => sameDay(l.takenAt, day)).length,
    now: i === 6,
  }));

  const week = workouts.filter((w) => w.createdAt >= days[0].getTime());
  const before = workouts.filter((w) => w.createdAt < days[0].getTime() && w.createdAt >= days[0].getTime() - 7 * 86_400_000);
  const minutes = (list: typeof workouts) => list.reduce((n, w) => n + w.duration, 0);
  const kcal = week.reduce((n, w) => n + (w.caloriesBurned ?? 0), 0);
  const change = minutes(before) ? Math.round((minutes(week) / minutes(before) - 1) * 100) : null;

  return (
    <Block title="Things done each day" data-cy="weekly-activity-chart">
      <div className="pt-2">
        <Bars data={data} label="Things done each day" />
      </div>
      {isOn("health") && (
        <p className="mt-2 text-[0.9375rem] text-muted-foreground">
          Workouts this week: {(minutes(week) / 60).toFixed(1)} h{kcal > 0 && `, ${kcal} kcal`}
          {change !== null && `, ${change >= 0 ? "+" : ""}${change}% on the week before`}
        </p>
      )}
    </Block>
  );
}
