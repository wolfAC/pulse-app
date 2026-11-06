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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDuration, formatWorkoutDate } from "@/features/health/utils";
import { cn, capitalizeFirst } from "@/lib/utils";
import {
  Clock,
  Flame,
  MoreHorizontal,
  Pencil,
  Route,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { workoutConfig } from "../constants";
import { WorkoutCardProps } from "../types";

export function WorkoutCard({ workout, onEdit, onDelete }: WorkoutCardProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const config = workoutConfig[workout.type];
  const Icon = config.icon;

  return (
    <>
      <Card className="overflow-hidden group">
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="icon-tile size-12 rounded-xl">
                <Icon className={cn("size-6", config.color)} aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-[0.9375rem] font-semibold tracking-tight">{capitalizeFirst(workout.name)}</h3>
                <p className="text-xs text-muted-foreground">{formatWorkoutDate(workout.createdAt)}</p>
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9 rounded-lg text-muted-foreground hover:text-foreground"
                >
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                  <span className="sr-only">Workout actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit?.(workout.id)}>
                  <Pencil className="size-4 mr-2" aria-hidden="true" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setDeleteOpen(true)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="size-4 mr-2" aria-hidden="true" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <Badge variant="secondary" className="mb-4">{config.label}</Badge>

          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col items-center p-2 rounded-xl bg-foreground/[0.04]">
              <Clock className="size-4 text-muted-foreground mb-1" aria-hidden="true" />
              <span className="text-sm font-semibold tracking-tight tabular-nums">{formatDuration(workout.duration)}</span>
              <span className="text-[11px] text-muted-foreground">Duration</span>
            </div>
            <div className="flex flex-col items-center p-2 rounded-xl bg-foreground/[0.04]">
              <Flame className="size-4 text-chart-3 mb-1" aria-hidden="true" />
              <span className="text-sm font-semibold tracking-tight tabular-nums">{workout.caloriesBurned}</span>
              <span className="text-[11px] text-muted-foreground">Calories</span>
            </div>
            {workout.distance !== undefined && (
              <div className="flex flex-col items-center p-2 rounded-xl bg-foreground/[0.04]">
                <Route className="size-4 text-info mb-1" aria-hidden="true" />
                <span className="text-sm font-semibold tracking-tight tabular-nums">{workout.distance}km</span>
                <span className="text-[11px] text-muted-foreground">Distance</span>
              </div>
            )}
          </div>

          {workout.notes && (
            <p className="mt-3 text-xs text-muted-foreground border-t border-border pt-3">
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
