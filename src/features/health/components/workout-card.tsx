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
import { cn } from "@/lib/utils";
import {
  Clock,
  Flame,
  MoreHorizontal,
  Pencil,
  Route,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { workoutConfig } from "../constants";
import { WorkoutCardProps } from "../types";

export function WorkoutCard({ workout, onEdit, onDelete }: WorkoutCardProps) {
  const [editLoading, setEditLoading] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const pathname = usePathname();
  const config = workoutConfig[workout.type];

  useEffect(() => {
    setEditLoading(false);
  }, [pathname]);
  const Icon = config.icon;

  return (
    <>
      <Card className="overflow-hidden group hover:border-primary/30 transition-colors">
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className={cn("flex size-12 items-center justify-center rounded-xl", config.bgColor)}>
                <Icon className={cn("size-6", config.color)} />
              </div>
              <div>
                <h3 className="font-semibold">{workout.name}</h3>
                <p className="text-xs text-muted-foreground">{formatWorkoutDate(workout.createdAt)}</p>
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-transparent"
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => { setEditLoading(true); onEdit?.(workout); }}
                  disabled={editLoading}
                >
                  {editLoading
                    ? <span className="size-4 mr-2 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    : <Pencil className="size-4 mr-2" />}
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setDeleteOpen(true)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="size-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <Badge variant="secondary" className="mb-4">{config.label}</Badge>

          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col items-center p-2 rounded-lg bg-muted/50">
              <Clock className="size-4 text-muted-foreground mb-1" />
              <span className="text-sm font-semibold">{formatDuration(workout.duration)}</span>
              <span className="text-[10px] text-muted-foreground">Duration</span>
            </div>
            <div className="flex flex-col items-center p-2 rounded-lg bg-muted/50">
              <Flame className="size-4 text-orange-500 mb-1" />
              <span className="text-sm font-semibold">{workout.caloriesBurned}</span>
              <span className="text-[10px] text-muted-foreground">Calories</span>
            </div>
            {workout.distance !== undefined && (
              <div className="flex flex-col items-center p-2 rounded-lg bg-muted/50">
                <Route className="size-4 text-sky-500 mb-1" />
                <span className="text-sm font-semibold">{workout.distance}km</span>
                <span className="text-[10px] text-muted-foreground">Distance</span>
              </div>
            )}
          </div>

          {workout.notes && (
            <p className="mt-3 text-xs text-muted-foreground border-t border-border pt-3">
              {workout.notes}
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
