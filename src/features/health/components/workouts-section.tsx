"use client";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MONTHS } from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/useHealth";
import { formatDuration } from "@/features/health/utils";
import { healthRepo } from "@/repositories/healthRepo";
import { Clock, Dumbbell, Flame } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { WorkoutCard } from "./workout-card";
import { WorkoutsSectionProps } from "../types";

export function WorkoutsSection({ userEmail, isLoading }: WorkoutsSectionProps) {
  const router = useRouter();
  const { workouts: allWorkouts } = useHealth({ userEmail });

  const [selectedYear, setSelectedYear] = useState<string>(
    new Date().getFullYear().toString(),
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().getMonth().toString(),
  );

  const workouts = useMemo(
    () =>
      allWorkouts.filter((w) => {
        const date = new Date(w.createdAt);
        return (
          date.getFullYear().toString() === selectedYear &&
          date.getMonth().toString() === selectedMonth
        );
      }),
    [allWorkouts, selectedYear, selectedMonth],
  );

  const totalCalories = workouts.reduce((sum, w) => sum + w.caloriesBurned, 0);
  const totalDuration = workouts.reduce((sum, w) => sum + w.duration, 0);

  const handleDelete = async (id: string) => {
    await healthRepo.deleteWorkout(id);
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

      {/* Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <Select
          value={selectedYear}
          onValueChange={setSelectedYear}
        >
          <SelectTrigger className="h-8 w-24 shrink-0 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: 5 }, (_, i) => {
              const year = new Date().getFullYear() - i;
              return (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>

        <Select
          value={selectedMonth}
          onValueChange={setSelectedMonth}
        >
          <SelectTrigger className="h-8 w-32 shrink-0 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((month, i) => (
              <SelectItem key={month} value={i.toString()}>
                {month}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Workout cards */}
      {workouts.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="No workouts yet"
          isLoading={isLoading}
          description="Log your first workout to start monitoring your fitness activity."
          action={{
            label: "Add Entry",
            onClick: () => router.push("/health/add"),
          }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workouts.map((workout) => (
            <WorkoutCard
              key={workout.id}
              workout={workout}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
