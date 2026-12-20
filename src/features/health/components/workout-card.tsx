"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Ring } from "@/components/ui/ring";
import { formatDuration, formatWorkoutDate } from "@/features/health/utils";
import { capitalizeFirst } from "@/lib/utils";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { workoutConfig } from "../constants";
import { WorkoutCardProps } from "../types";

function formatPace(minutes: number, km: number) {
  const perKm = minutes / km;
  const mins = Math.floor(perKm);
  const secs = Math.round((perKm - mins) * 60);
  return secs === 60 ? `${mins + 1}:00 /km` : `${mins}:${String(secs).padStart(2, "0")} /km`;
}

export function WorkoutCard({ workout, weekTotal, onEdit, onDelete }: WorkoutCardProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const config = workoutConfig[workout.type];
  const Icon = config.icon;
  const title = capitalizeFirst(workout.name);

  const hasDistance = workout.distance !== undefined && workout.distance > 0;
  const part = hasDistance ? (workout.distance ?? 0) : workout.duration;
  const total = hasDistance ? weekTotal.distance : weekTotal.duration;
  const share = total > 0 ? Math.min(100, Math.round((part / total) * 100)) : 0;
  const unitLabel = hasDistance ? "km" : "min";
  const round = (n: number) => Math.round(n * 10) / 10;

  return (
    <>
      <Card className="card-tint group overflow-hidden rounded-3xl" data-cy="workout-card">
        <CardContent className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 text-base font-medium tracking-tight">
              <button
                type="button"
                onClick={() => onEdit?.(workout.id)}
                aria-label={`Edit ${title}`}
                className="pressable flex min-h-11 min-w-0 items-center gap-2 rounded-lg text-left"
              >
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="truncate">{title}</span>
              </button>
            </h3>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Delete ${title}`}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Ring value={share} size={104} strokeWidth={11} label={`${share} percent of this week's ${hasDistance ? "distance" : "duration"}`}>
              <b className="text-xl font-medium tabular-nums">{share}%</b>
              <span className="text-xs text-muted-foreground">of weekly</span>
            </Ring>
            <div className="min-w-36 flex-1 space-y-1">
              <p className="text-xs text-muted-foreground">
                {config.label} · {formatWorkoutDate(workout.createdAt)}
              </p>
              <div className="text-3xl font-medium tracking-tight tabular-nums">
                {hasDistance ? `${workout.distance} km` : formatDuration(workout.duration)}
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                This week: {round(part)} of {round(total)} {unitLabel}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-3">
            <div>
              <dt className="text-xs text-muted-foreground">Time</dt>
              <dd className="text-sm font-medium tabular-nums">{formatDuration(workout.duration)}</dd>
            </div>
            {hasDistance && workout.duration > 0 && (
              <div>
                <dt className="text-xs text-muted-foreground">Pace</dt>
                <dd className="text-sm font-medium tabular-nums">
                  {formatPace(workout.duration, workout.distance ?? 1)}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-muted-foreground">Energy</dt>
              <dd className="text-sm font-medium tabular-nums">{workout.caloriesBurned} kcal</dd>
            </div>
          </dl>

          {workout.notes && (
            <p className="border-t border-border pt-3 text-xs text-muted-foreground">
              {capitalizeFirst(workout.notes)}
            </p>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete workout?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{workout.name}&quot; will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row justify-end">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { setDeleteOpen(false); onDelete?.(workout.id); }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
