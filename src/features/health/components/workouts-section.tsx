"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useHealth } from "@/features/health/hooks/useHealth";
import { healthRepo } from "@/repositories/healthRepo";
import { Clock, Dumbbell, Flame, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { WorkoutCard } from "./workout-card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDuration } from "@/features/health/utils";
import { WorkoutsSectionProps } from "../types";

export function WorkoutsSection({
  userEmail,
  isLoading,
}: WorkoutsSectionProps) {
  const router = useRouter();
  const { workouts: allWorkouts } = useHealth({ userEmail });

  const [selectedYear, setSelectedYear] = useState<string>(
    new Date().getFullYear().toString(),
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().getMonth().toString(),
  );

  // Scope to current user only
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
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                <Dumbbell className="size-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{workouts.length}</p>
                <p className="text-xs text-muted-foreground">Total workouts</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-orange-500/10">
                <Flame className="size-5 text-orange-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {totalCalories.toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">Calories burned</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-500/10">
                <Clock className="size-5 text-emerald-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {formatDuration(totalDuration)}
                </p>
                <p className="text-xs text-muted-foreground">Total duration</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4">
          <CardTitle className="text-base font-medium flex justify-between gap-2">
            <>
              <TrendingUp className="size-4 text-muted-foreground" />
              Recent Workouts
            </>

            <Badge variant="secondary" className="text-xs">
              {workouts.length} workout{workouts.length !== 1 ? "s" : ""}
            </Badge>
          </CardTitle>
          <div className="flex items-center gap-2">
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-24 h-8 text-xs">
                <SelectValue placeholder="Year" />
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
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-32 h-8 text-xs">
                <SelectValue placeholder="Month" />
              </SelectTrigger>
              <SelectContent>
                {[
                  "January",
                  "February",
                  "March",
                  "April",
                  "May",
                  "June",
                  "July",
                  "August",
                  "September",
                  "October",
                  "November",
                  "December",
                ].map((month, i) => (
                  <SelectItem key={month} value={i.toString()}>
                    {month}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>
    </div>
  );
}
