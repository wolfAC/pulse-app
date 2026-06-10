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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { RootState } from "@/store/index";
import { formatSimpleDate } from "@/utils/formatters";
import { Calendar, Pencil, Trash2 } from "lucide-react";
import { useSelector } from "react-redux";
import { LearningItem } from "@/features/learning/types";
import { Badge } from "@/components/ui/badge";
import { LearningStatusBadge } from "./learning-status-badge";

export interface LearningCardProps {
  item: LearningItem;
  onEdit: (item: LearningItem) => void;
  onDelete: (id: string) => void;
}

export function LearningCard({ item, onEdit, onDelete }: LearningCardProps) {
  const isLoading = useSelector((state: RootState) => state.app.loading);
  const isCompleted = (item.status === "completed" || item.status === "passed" || item.status === "watched" || item.status === "read" || item.status === "mastered" || item.status === "solved" || item.status === "done");

  const displayDate = item.completedDate || item.startDate || item.createdAt;

  const calculateProgress = () => {
    if (item.type === "course" && item.totalHours) {
      return Math.round((item.completedHours ?? 0) / item.totalHours * 100);
    }
    if (item.type === "book" && item.totalPages) {
      return Math.round((item.currentPage ?? 0) / item.totalPages * 100);
    }
    if (item.type === "drill" && item.totalReps) {
      return Math.round((item.completedReps ?? 0) / item.totalReps * 100);
    }
    return isCompleted ? 100 : 0;
  };

  return (
    <Card
      className={`cursor-pointer transition-all hover:border-primary/50 hover:shadow-md ${
        isCompleted ? "opacity-70" : ""
      }`}
      onClick={() => onEdit(item)}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-4 shrink-0 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-[10px]">
              {item.type[0].toUpperCase()}
            </div>
            <h3 className={`font-semibold leading-tight truncate ${isCompleted ? "line-through" : ""}`}>
              {item.title}
            </h3>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-foreground"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(item);
              }}
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <Pencil className="size-3.5" />
              )}
              <span className="sr-only">Edit item</span>
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground hover:text-destructive"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Trash2 className="size-3.5" />
                  <span className="sr-only">Delete item</span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete item?</AlertDialogTitle>
                  <AlertDialogDescription>
                    &quot;{item.title}&quot; will be permanently deleted.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(item.id);
                    }}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-medium">{calculateProgress()}%</span>
          </div>
          <Progress value={calculateProgress()} className="h-2" />
        </div>

        <div className="flex flex-wrap gap-2">
           <LearningStatusBadge item={item} />
           {item.platform && (
             <Badge variant="outline" className="text-xs text-muted-foreground">
               {item.platform}
             </Badge>
           )}
           {item.author && (
             <Badge variant="outline" className="text-xs text-muted-foreground">
               by {item.author}
             </Badge>
           )}
        </div>

        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="size-3.5" />
            <span>{formatSimpleDate(new Date(displayDate))}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
