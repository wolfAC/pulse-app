"use client";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { useHealth } from "@/features/health/hooks/useHealth";
import { formatDuration } from "@/features/health/utils";
import { healthRepo } from "@/repositories/healthRepo";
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

  const handleEdit = (id: string) => {
    router.push(`/health/workout/edit/${id}`);
  };

  const handleDelete = async (id: string) => {
    try {
      await healthRepo.deleteWorkout(id);
      toast({ title: "Workout deleted", description: "The workout has been removed." });
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to delete workout", description: error instanceof Error ? error.message : "Could not delete the workout. Please try again." });
    }
  };

  return (
    <div className="space-y-4">
      {/* Stats strip */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="grid grid-cols-3 divide-x divide-border">
            {[
              {
                icon: Dumbbell,
                label: "Workouts",
                value: String(workouts.length),
                bgColor: "bg-primary/10",
                iconColor: "text-primary",
                color: "text-foreground",
              },
              {
                icon: Flame,
                label: "Calories",
                value: totalCalories.toLocaleString(),
                bgColor: "bg-orange-500/10",
                iconColor: "text-orange-500",
                color: "text-orange-600",
              },
              {
                icon: Clock,
                label: "Duration",
                value: formatDuration(totalDuration),
                bgColor: "bg-emerald-500/10",
                iconColor: "text-emerald-500",
                color: "text-emerald-600",
              },
            ].map(({ icon: Icon, label, value, bgColor, iconColor, color }) => (
              <div
                key={label}
                className="flex flex-col items-center justify-center gap-1 p-3 text-center"
              >
                <div
                  className={cn(
                    "flex size-7 items-center justify-center rounded-lg",
                    bgColor,
                  )}
                >
                  <Icon className={cn("size-3.5", iconColor)} />
                </div>
                <p className="text-[11px] text-muted-foreground leading-none">
                  {label}
                </p>
                <p className={cn("text-base font-bold leading-tight", color)}>
                  {value}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filter */}
      <DateFilter value={selectedMonthKey} onChange={setSelectedMonthKey} variant="month" dataCy="workouts-month-filter" fitContent />

      {/* Workout cards */}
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
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
