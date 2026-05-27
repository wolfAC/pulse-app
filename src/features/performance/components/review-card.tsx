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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { ReviewCardProps } from "@/features/performance/types";
import { formatReviewDate } from "@/features/performance/utils";
import { cn } from "@/lib/utils";
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Pencil,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { RadialScore } from "./radial-score";
import {
  metricIcons,
  metricLabels,
  periodLabels,
  periodStyles,
} from "../constants";

export function ReviewCard({ review, onEdit, onDelete }: ReviewCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const styles = periodStyles[review.period] ?? {
    period: "bg-secondary text-secondary-foreground border-border",
    score: "bg-secondary text-secondary-foreground border-border",
    indicator: "from-primary via-accent to-primary/50",
    radialColor: "text-primary stroke-primary",
    progressColor: "[&>div]:bg-primary",
  };

  return (
    <Card
      data-cy="review-card"
      className="group relative overflow-hidden transition-all hover:border-primary/50"
    >
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CardHeader className="pb-3 pl-5">
          {/* Top row */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <RadialScore
                score={review.overallScore}
                size="md"
                color={styles.radialColor}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <Badge
                    variant="outline"
                    className={cn("text-xs", styles.period)}
                  >
                    {periodLabels[review.period]}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={cn("text-xs", styles.score)}
                  >
                    Score: {review.overallScore}
                  </Badge>
                </div>
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground min-w-0">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate text-xs">
                    {formatReviewDate(review.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Button
                data-cy="review-edit-button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={() => onEdit(review)}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className="sr-only">Edit review</span>
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="sr-only">Delete review</span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete review?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This {periodLabels[review.period].toLowerCase()} review
                      from {formatReviewDate(review.createdAt)} will be
                      permanently deleted.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={() => onDelete(review.id)}
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              </CollapsibleTrigger>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pl-1 pt-4 border-t border-border" />

          {/* Metrics — 2 cols on mobile, 4 on sm+ */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pl-1">
            {(
              Object.keys(review.metrics) as Array<keyof typeof review.metrics>
            ).map((key) => {
              const Icon = metricIcons[key];
              const value = review.metrics[key];
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{metricLabels[key]}</span>
                  </div>
                  <Progress
                    value={value}
                    className={cn("h-1.5", styles.progressColor)}
                  />
                  <span className="text-xs font-medium">{value}%</span>
                </div>
              );
            })}
          </div>
        </CardHeader>

        <CollapsibleContent>
          <div className="pl-4 pr-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pl-1 pt-4 border-t border-border" />
          </div>

          <CardContent className="pt-0 pl-5 space-y-4">
            {review.highlights.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-accent">
                  <Lightbulb className="h-4 w-4" />
                  Highlights
                </div>
                <ul className="space-y-1 pl-6">
                  {review.highlights.map((item, idx) => (
                    <li
                      key={idx}
                      className="text-sm text-muted-foreground list-disc"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {review.blockers.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                  <AlertCircle className="h-4 w-4" />
                  Blockers
                </div>
                <ul className="space-y-1 pl-6">
                  {review.blockers.map((item, idx) => (
                    <li
                      key={idx}
                      className="text-sm text-muted-foreground list-disc"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {review.improvements.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-primary">
                  <TrendingUp className="h-4 w-4" />
                  Areas for Improvement
                </div>
                <ul className="space-y-1 pl-6">
                  {review.improvements.map((item, idx) => (
                    <li
                      key={idx}
                      className="text-sm text-muted-foreground list-disc"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {review.notes && (
              <div className="rounded-lg bg-muted/30 p-3 text-sm text-muted-foreground">
                {review.notes}
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
