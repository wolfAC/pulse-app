"use client";

import { Dumbbell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { DateFilter } from "@/components/ui/date-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { Bars, Block, Row } from "@/components/ui/plate-parts";
import { workoutTypes } from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/queries";
import type { Workout } from "@/features/health/types";
import { formatDay, formatDuration, monthKey, toDateStr, weekStart, workoutTime } from "@/features/health/utils";
import { capitalizeFirst } from "@/lib/utils";

export function WorkoutsSection({ userEmail }: { userEmail?: string }) {
  const router = useRouter();
  const { workouts } = useHealth({ userEmail });
  const [month, setMonth] = useState(() => monthKey(Date.now()));

  if (!workouts.length) {
    return (
      <div className="[column-span:all]">
        <EmptyState
          icon={Dumbbell}
          title="No workouts yet"
          description="Log your first workout to start monitoring your fitness activity."
          action={{ label: "Add workout", onClick: () => router.push("/health/workout/add") }}
        />
      </div>
    );
  }

  const sorted = [...workouts].sort((a, b) => b.createdAt - a.createdAt);
  const from = weekStart(Date.now());
  const thisWeek = sorted.filter((w) => w.createdAt >= from);
  const inMonth = sorted.filter((w) => monthKey(w.createdAt) === month);
  const earlier = inMonth.filter((w) => w.createdAt < from);

  const minutes = Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - (6 - i));
    const key = toDateStr(day);
    return {
      label: day.toLocaleDateString("en-US", { weekday: "short" }),
      value: workouts.filter((w) => toDateStr(new Date(w.createdAt)) === key).reduce((sum, w) => sum + w.duration, 0),
      now: i === 6,
    };
  });

  const row = (w: Workout) => {
    const name = capitalizeFirst(w.name);
    const day = formatDay(w.createdAt);
    return (
      <Row
        key={w.id}
        data-cy="workout-card"
        icon={workoutTypes.find((t) => t.type === w.type)?.icon}
        title={name}
        sub={[w.distance ? `${w.distance} km` : w.notes && capitalizeFirst(w.notes), day === "Today" || day === "Yesterday" ? day.toLowerCase() : day].filter(Boolean).join(", ")}
        value={workoutTime(w.duration)}
        onOpen={() => router.push(`/health/workout/edit/${w.id}`)}
        openLabel={`Edit ${name}`}
      />
    );
  };

  return (
    <>
      <Block title="This week">
        {thisWeek.length ? thisWeek.map(row) : <p className="py-4 text-muted-foreground">Nothing yet this week.</p>}
      </Block>
      <Block title="Minutes a day" className="lg:break-before-column lg:pt-0">
        <Bars label="Workout minutes, last 7 days" data={minutes} />
      </Block>
      <Block
        title="Earlier"
        action={<div className="w-52"><DateFilter value={month} onChange={setMonth} variant="month" dataCy="workouts-month-filter" fitContent /></div>}
      >
        <p className="text-[0.9375rem] text-muted-foreground" data-cy="summary-strip">
          {inMonth.length} {inMonth.length === 1 ? "workout" : "workouts"} in the month, {inMonth.reduce((sum, w) => sum + w.caloriesBurned, 0).toLocaleString()} kcal, {formatDuration(inMonth.reduce((sum, w) => sum + w.duration, 0))}
        </p>
        {earlier.map(row)}
      </Block>
    </>
  );
}
