"use client";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { useHealth } from "@/features/health/hooks/queries";
import { formatDuration } from "@/features/health/utils";
import { useDeleteWorkout } from "@/features/health/hooks/mutations";
import { DateFilter } from "@/components/ui/date-filter";
import { Clock, Dumbbell, Flame } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { WorkoutCard } from "./workout-card";
import { WorkoutsSectionProps } from "../types";
import { toast } from "@/hooks/use-toast";

export function WorkoutsSection({
  userEmail,
  isLoading,
}: WorkoutsSectionProps) {
  const router = useRouter();
  const { workouts: allWorkouts } = useHealth({ userEmail });
  // With no workouts at all there is nothing to filter or summarise.
  const hasData = allWorkouts.length > 0;
  const deleteWorkout = useDeleteWorkout();

  const [selectedMonthKey, setSelectedMonthKey] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  const workouts = useMemo(
    () =>
      allWorkouts.filter((w) => {
        const d = new Date(w.createdAt);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        return key === selectedMonthKey;
      }),
    [allWorkouts, selectedMonthKey],
  );

  const totalCalories = workouts.reduce((sum, w) => sum + w.caloriesBurned, 0);
  const totalDuration = workouts.reduce((sum, w) => sum + w.duration, 0);

  // Distance and duration of the calendar week (Monday start) a workout falls in.
  const weekTotalFor = (createdAt: number) => {
    const start = new Date(createdAt);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const from = start.getTime();
    const to = from + 7 * 86400000;
    return allWorkouts
      .filter((w) => w.createdAt >= from && w.createdAt < to)
      .reduce(
        (acc, w) => ({
          distance: acc.distance + (w.distance ?? 0),
          duration: acc.duration + w.duration,
        }),
        { distance: 0, duration: 0 },
      );
  };

  const handleEdit = (id: string) => {
    router.push(`/health/workout/edit/${id}`);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteWorkout.mutateAsync(id);
      toast({ title: "Workout deleted", description: "The workout has been removed." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to delete workout",
        description:
          error instanceof Error
            ? error.message
            : "Could not delete the workout. Please try again.",
      });
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Fixed header */}
      {hasData && (
      <div className="shrink-0 space-y-4">
        {/* Filter */}
        <DateFilter
          value={selectedMonthKey}
          onChange={setSelectedMonthKey}
          variant="month"
          dataCy="workouts-month-filter"
          fitContent
        />
      </div>
      )}

      {/* Scrollable workout cards */}
      <div className={cn("flex-1 overflow-y-auto no-scrollbar", hasData && "mt-4")}>
        {hasData && (
        <div className="pb-4">
        {/* Stats strip */}
        <Card className="overflow-hidden" data-cy="summary-strip">
          <CardContent className="p-0">
            <div className="grid grid-cols-3">
              {[
                {
                  icon: Dumbbell,
                  label: "Workouts",
                  value: String(workouts.length),
                  iconColor: "text-primary",
                },
                {
                  icon: Flame,
                  label: "Calories",
                  value: totalCalories.toLocaleString(),
                  iconColor: "text-chart-3",
                },
                {
                  icon: Clock,
                  label: "Duration",
                  value: formatDuration(totalDuration),
                  iconColor: "text-success",
                },
              ].map(({ icon: Icon, label, value, iconColor }, index) => (
                <div
                  key={label}
                  className="relative flex flex-col items-center justify-center gap-1 py-3.5 text-center"
                >
                  {index > 0 && (
                    <span
                      aria-hidden
                      className="absolute inset-y-[22%] left-0 w-px bg-border"
                    />
                  )}
                  <div className="flex items-baseline justify-center gap-1.5">
                    <Icon className={cn("size-3.5", iconColor)} aria-hidden="true" />
                    <span className="text-lg font-semibold tracking-tight tabular-nums leading-none">
                      {value}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        </div>
        )}
        {workouts.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title="No workouts yet"
            isLoading={isLoading}
            centered
            description="Log your first workout to start monitoring your fitness activity."
            action={{
              label: "Add Entry",
              onClick: () => router.push("/health/workout/add"),
            }}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workouts.map((workout) => (
              <WorkoutCard
                key={workout.id}
                workout={workout}
                weekTotal={weekTotalFor(workout.createdAt)}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
